import { AhoCorasick } from '../aho';
import type { Lexicon } from '../lexicon';
import { before, matches, type Detector, type RawSpan } from './context';

const PREFIX =
  '(?:ul\\.|ulica|ulicy|ulicę|ulicą|al\\.|aleja|alei|aleję|pl\\.|plac|placu|os\\.|osiedle|osiedla|osiedlu|skwer|rondo|bulwar)';
// A street name: 1-5 words that are capitalised, numbers (3 Maja), Roman numerals (Jana Pawła II) or short joiners.
const NAME_WORD =
  "(?:\\p{Lu}[\\p{L}'.-]*|\\d{1,2}|[IVX]{1,4}|i|z|w|nad|pod|na|de|ks\\.|św\\.|gen\\.|marsz\\.|al\\.|prof\\.|dr\\.?)";
const NAME = `${NAME_WORD}(?:\\s+${NAME_WORD}){0,5}`;
const NUMBER =
  '\\d{1,4}[A-Za-z]?(?:\\s?[/-]\\s?\\d{1,4}[A-Za-z]?)?(?:\\s*(?:m\\.|m|lok\\.|lokal|lokalu|mieszkania|mieszk\\.|apt\\.)\\s*\\d{1,4}[A-Za-z]?)?';
const POSTAL = '\\d{2}-\\d{3}';
const CITY = "\\p{Lu}[\\p{L}'-]+(?:[ -]\\p{Lu}[\\p{L}'-]+){0,2}";

const STREET_RE = new RegExp(
  `(?<![\\p{L}])${PREFIX}\\s*${NAME}\\s+${NUMBER}(?:\\s*,?\\s*(?:${POSTAL})\\s+${CITY})?`,
  'gu',
);
// Street with a number but no prefix, only when the street name is known: "Marszałkowska 10/5".
const POSTAL_CITY_RE = new RegExp(`(?<![\\d-])${POSTAL}\\s+${CITY}`, 'gu');

function trimTrailing(text: string, start: number, end: number): number {
  while (end > start && /[\s,.;]/.test(text[end - 1]!)) end--;
  return end;
}

/** Cuts a street match before words that start a new clause. */
function cutAtStopWords(value: string): string {
  const m = /\s(?:w|we|i|oraz|lub|na|do|od|przez|za|przy)\s\p{Ll}/u.exec(value);
  return m ? value.slice(0, m.index) : value;
}

export const detectAddresses: Detector = ({ text, lexicon }) => {
  const out: RawSpan[] = [];
  for (const m of matches(STREET_RE, text)) {
    const value = cutAtStopWords(m[0]);
    if (!/\d/.test(value)) continue;
    const end = trimTrailing(text, m.index, m.index + value.length);
    out.push({ start: m.index, end, type: 'ADDRESS', confidence: 0.95, source: 'street' });
  }
  for (const m of matches(POSTAL_CITY_RE, text)) {
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'ADDRESS',
      confidence: 0.93,
      source: 'postal-city',
    });
  }
  out.push(...knownStreets(text, lexicon));
  return out;
};

let streetAutomaton: { lexicon: Lexicon; ac: AhoCorasick<string> } | undefined;
function knownStreets(text: string, lexicon: Lexicon): RawSpan[] {
  if (!streetAutomaton || streetAutomaton.lexicon !== lexicon) {
    const ac = new AhoCorasick<string>(false);
    for (const s of lexicon.streets) {
      // Streets are stored lower-case; match the capitalised form only.
      const proper = s.replace(
        /(^|\s)(\p{L})/gu,
        (_, p: string, c: string) => p + c.toLocaleUpperCase('pl'),
      );
      ac.add(proper, s);
      // Streets are named in the locative after "przy": Marszałkowska → Marszałkowskiej, Długa → Długiej.
      if (/(sk|ck|dzk)a$/.test(proper)) ac.add(proper.slice(0, -1) + 'iej', s);
      else if (/a$/.test(proper)) ac.add(proper.slice(0, -1) + 'ej', s);
    }
    streetAutomaton = { lexicon, ac };
  }
  const out: RawSpan[] = [];
  for (const hit of streetAutomaton.ac.search(text)) {
    const rest = /^\s+(\d{1,4}[A-Za-z]?(?:\s?\/\s?\d{1,4}[A-Za-z]?)?)(?![\d\p{L}])/u.exec(
      text.slice(hit.end),
    );
    if (!rest) continue;
    const b = before(text, hit.start, 12);
    if (/(przy|zam\.|zamieszkał|mieszka|adres|siedzib)/.test(b) || /\bprzy\s*$/.test(b)) {
      out.push({
        start: hit.start,
        end: hit.end + rest[0].length,
        type: 'ADDRESS',
        confidence: 0.85,
        source: 'known-street',
      });
    }
  }
  return out;
}

// Before a city name: a preposition of place or a label that ties the place to a person or a deal.
const CITY_CUE =
  /(?:(?:^|[\s(,])(?:w|we|z|ze|do|koło|k\.)|ur\.|urodzon\p{L}*\s+w|zam\.|zamieszkał\p{L}*\s+w|siedzib\p{L}*\s+w|lokalizacja|miejscowość|miejscowości|miasto|miejsce urodzenia|miejsce zamieszkania)\s*:?\s*$/u;
// Institutions named after their seat ("Sąd Rejonowy we Wrocławiu") are public; a city there alone
// is not personal data.
const INSTITUTION =
  /(sąd|sądu|sądzie|prokurat|urzęd|urząd|trybuna|izb[aiy]|komornik|uniwersytet|politechnik|akademi|ministerstw|starostw|policj|komend|kuri|archidiecez|oddział|wydział)[^.;]{0,40}$/u;

/**
 * Cities from the dictionary. In the strict profile every known city is marked. In the standard
 * profile only a city tied to a person or a contract: "ur. w Krakowie", "z siedzibą we Wrocławiu",
 * "zawarta … we Wrocławiu", "lokalizacja: Poznań". All forms of a marked city are propagated.
 */
export const detectCities: Detector = ({ text, tokens, lexicon, profile }) => {
  const out: RawSpan[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]!;
    if (!t.upper || !t.isWord) continue;
    // Try three, two and one word spans.
    for (let len = 3; len >= 1; len--) {
      const last = tokens[i + (len - 1) * 1];
      if (!last) continue;
      const slice = text.slice(t.start, tokens[i + len - 1]!.end);
      if (len > 1 && !/^[\p{L}' -]+$/u.test(slice)) continue;
      const base = lexicon.cityForms.get(slice.toLocaleLowerCase('pl'));
      if (base) {
        const end = t.start + slice.length;
        let confidence = 0.85;
        if (profile !== 'strict') {
          const b = before(text, t.start, 60);
          if (!CITY_CUE.test(b) || INSTITUTION.test(b)) break;
          confidence = 0.8;
        }
        out.push({
          start: t.start,
          end,
          type: 'CITY',
          confidence,
          source: profile === 'strict' ? 'city' : 'city-context',
          key: 'CITY:' + base.toLocaleLowerCase('pl'),
          forms: lexicon
            .formsOfCity(base)
            .map((f) =>
              f.replace(
                /(^|[\s-])(\p{L})/gu,
                (_, p: string, c: string) => p + c.toLocaleUpperCase('pl'),
              ),
            ),
        });
        i += len - 1;
        break;
      }
    }
  }
  return out;
};

// "gmina Nowa Wieś", "Urząd Gminy Kamionka", "Wójt Gminy …", "sołectwo Zalesie", "powiat płoński".
const MUNICIPALITY =
  /(?<![\p{L}])(?:gmin(?:a|y|ie|ę|ą|ach)|sołectw(?:o|a|ie|em))(?:\s+(?:wiejsk|miejsk|miejsko-wiejsk)\p{L}*)?\s*:?\s+/giu;
const COUNTY = /(?<![\p{L}])powi(?:at|atu|atowi|atem|ecie|aty|atów)\s*:?\s+/giu;
const COUNTY_ADJ = /^(\p{Ll}+?)(sk|ck|dzk)(?:i|iego|iemu|im)(?![\p{L}])/u;
const NAME_WORD_RE = /(\p{Lu}[\p{L}-]*)(?=[\s,.;:)]|$)\s*/uy;
// Capitalised words that follow "gminy" but are not its name.
const NOT_NAME =
  /^(?:Wydział\p{L}*|Urz[ąę]d\p{L}*|Rad\p{L}*|Wójt\p{L}*|Burmistrz\p{L}*|Zarząd\p{L}*|Referat\p{L}*|Skarb\p{L}*|Powiat\p{L}*|Województw\p{L}*|Obręb\p{L}*|Gmin\p{L}*|Sołectw\p{L}*|Miasta|Miasto|Spółk\p{L}*|Strony|Wnioskodawc\p{L}*|Inwestor\p{L}*|Dzierżawc\p{L}*|Wydzierżawiając\p{L}*|Zamawiając\p{L}*|Wykonawc\p{L}*)$/u;

function capitalise(f: string): string {
  return f.replace(
    /(^|[\s-])(\p{L})/gu,
    (_, p: string, c: string) => p + c.toLocaleUpperCase('pl'),
  );
}

/**
 * Names of municipalities, village districts and counties after "gmina", "Urząd Gminy",
 * "sołectwo" and "powiat". Only in the strict profile: the location of a project identifies it,
 * so the institution exception of {@link detectCities} does not apply here.
 */
export const detectMunicipalities: Detector = ({ text, lexicon, profile }) => {
  if (profile !== 'strict') return [];
  const out: RawSpan[] = [];
  for (const m of matches(MUNICIPALITY, text)) {
    const from = m.index + m[0].length;
    const words: Array<{ start: number; end: number }> = [];
    let pos = from;
    while (words.length < 3) {
      NAME_WORD_RE.lastIndex = pos;
      const w = NAME_WORD_RE.exec(text);
      if (!w || NOT_NAME.test(w[1]!)) break;
      words.push({ start: pos, end: pos + w[1]!.length });
      pos += w[0].length;
    }
    // "Miasta i Gminy Kamionka" names the town after "Gminy" again; take the longest known prefix.
    for (let n = words.length; n >= 1; n--) {
      const name = text.slice(from, words[n - 1]!.end);
      const base = lexicon.cityForms.get(name.toLocaleLowerCase('pl'));
      if (base || n === 1) {
        const end = base ? words[n - 1]!.end : words[words.length - 1]!.end;
        const raw = text.slice(from, end);
        out.push({
          start: from,
          end,
          type: 'CITY',
          confidence: 0.88,
          source: 'municipality',
          key: 'CITY:' + (base ?? raw).toLocaleLowerCase('pl'),
          forms: base ? lexicon.formsOfCity(base).map(capitalise) : [],
        });
        break;
      }
    }
  }
  for (const m of matches(COUNTY, text)) {
    const from = m.index + m[0].length;
    const adj = COUNTY_ADJ.exec(text.slice(from));
    if (adj) {
      const stem = adj[1]! + adj[2]!;
      out.push({
        start: from,
        end: from + adj[0].length,
        type: 'CITY',
        confidence: 0.88,
        source: 'county',
        key: 'CITY:powiat ' + stem + 'i',
        forms: ['i', 'iego', 'iemu', 'im'].map((e) => stem + e),
      });
      continue;
    }
    NAME_WORD_RE.lastIndex = from;
    const w = NAME_WORD_RE.exec(text);
    if (w && !NOT_NAME.test(w[1]!)) {
      const base = lexicon.cityForms.get(w[1]!.toLocaleLowerCase('pl'));
      out.push({
        start: from,
        end: from + w[1]!.length,
        type: 'CITY',
        confidence: 0.88,
        source: 'county',
        key: 'CITY:' + (base ?? w[1]!).toLocaleLowerCase('pl'),
        forms: base ? lexicon.formsOfCity(base).map(capitalise) : [],
      });
    }
  }
  return out;
};
