import { generateForms, lemmaCandidates, type Gender } from './inflection';

export interface RawLexicon {
  firstNamesM: string[];
  firstNamesF: string[];
  surnames: string[];
  commonWordSurnames: string[];
  cities: string[];
  streets: string[];
}

export interface FirstNameHit {
  lemma: string;
  gender: Gender;
}

export interface SurnameHit {
  lemma: string;
  gender: Gender;
  /** The surname is also a common word (Wilk, Kowal) and needs a first name, an initial or a trigger. */
  commonWord: boolean;
  /** Found in the dictionary (true) or guessed from a surname-like ending (false). */
  known: boolean;
}

export interface NameAnalysis {
  first?: FirstNameHit;
  surname?: SurnameHit;
}

/** Capitalised words that are never names in Polish legal and business documents. */
export const NON_NAMES = new Set(
  `sąd sądu sądowi sądem sądzie rejonowy rejonowego rejonowym okręgowy okręgowego okręgowym apelacyjny apelacyjnego
  apelacyjnym najwyższy najwyższego najwyższym administracyjny administracyjnego wojewódzki wojewódzkiego wojewódzkim
  naczelny naczelnego wydział wydziału wydziale cywilny cywilnego karny karnego gospodarczy gospodarczego pracy
  rodzinny rodzinnego ubezpieczeń społecznych prokuratura prokuratury prokuraturze prokurator prokuratora policja
  policji komenda komendy komendzie komendant urząd urzędu urzędzie skarbowy skarbowego skarb skarbu państwa
  rzeczpospolita rzeczypospolitej rzeczpospolitej polska polski polskiej polskiego kodeks kodeksu konstytucja
  konstytucji ustawa ustawy ustawie minister ministra ministerstwo ministerstwa sprawiedliwości finansów spółka spółki
  spółce spółką zarząd zarządu rada rady prezes prezesa dyrektor dyrektora wojewoda starosta burmistrz wójt prezydent
  zus krus nfz bank banku unia unii europejskiej europejska trybunał trybunału konstytucyjny konstytucyjnego
  styczeń stycznia luty lutego marzec marca kwiecień kwietnia maj maja czerwiec czerwca lipiec lipca sierpień sierpnia
  wrzesień września październik października listopad listopada grudzień grudnia poniedziałek wtorek środa czwartek
  piątek sobota niedziela umowa umowy umowie aneks załącznik załącznika pozew pozwu wyrok wyroku postanowienie
  postanowienia uzasadnienie uzasadnienia protokół protokołu wniosek wniosku pismo pisma strona strony stron
  powód powódka pozwany pozwana pozwanego pozwanej wnioskodawca uczestnik świadek oskarżony sędzia sędziego
  przewodniczący protokolant ławnik ławnicy referendarz pełnomocnik adwokat radca notariusz komornik kurator
  pan pani panu panią pana państwo szanowny szanowna szanowni dzień dnia dniu roku rok wartość kwota kwoty zł pln
  eur usd art ust pkt lit par nr tel fax email e-mail www ul al pl os gmina gminy gminie miasto miasta mieście
  powiat powiatu województwo województwa ii iii iv vi vii viii ix xi xii
  na w we z ze do od po przy za przez dla o oraz lub albo i a ale że który która które jest są był była było
  ten ta to te tym tej tego jego jej ich jako nie tak także również jednak według wobec wraz zgodnie
  sygn akt sygnatura ad hoc vat cit pit krs nip regon pesel iban swift bic`
    .split(/\s+/)
    .filter(Boolean),
);

/** Geographic and institutional adjectives that look like -ski surnames. */
const ADJECTIVE_NON_NAMES = new Set(
  `polski polska polskiego polskiej polskim polską warszawski warszawska warszawskiego warszawskiej krakowski
  krakowska krakowskiego krakowskiej mazowiecki mazowiecka mazowieckiego mazowieckiej śląski śląska śląskiego
  śląskiej wielkopolski wielkopolska wielkopolskiego wielkopolskiej małopolski małopolska małopolskiego
  małopolskiej pomorski pomorska pomorskiego pomorskiej łódzki łódzka łódzkiego łódzkiej gdański gdańska
  gdańskiego gdańskiej poznański poznańska poznańskiego poznańskiej wrocławski wrocławska wrocławskiego
  wrocławskiej lubelski lubelska lubelskiego lubelskiej podkarpacki podkarpacka podkarpackiego podkarpackiej
  świętokrzyski świętokrzyska świętokrzyskiego świętokrzyskiej podlaski podlaska podlaskiego podlaskiej
  kujawsko-pomorski kujawsko-pomorska kujawsko-pomorskiego lubuski lubuska lubuskiego opolski opolska opolskiego
  zachodniopomorski zachodniopomorska zachodniopomorskiego warmińsko-mazurski warmińsko-mazurska
  europejski europejska europejskiego europejskiej miejski miejska miejskiego miejskiej gminny gminna
  sądowy sądowa sądowego państwowy państwowa państwowego społeczny społeczna społecznego cywilnej karnej
  okręgowej rejonowej apelacyjnej najwyższej wojewódzkiej administracyjnej skarbowej handlowy handlowa
  handlowego narodowy narodowa narodowego krajowy krajowa krajowego krajowej centralny centralna centralnego
  rodzinnej gospodarczej pracowniczy zawodowy publiczny publiczna publicznego prywatny prywatna`
    .split(/\s+/)
    .filter(Boolean),
);

const SURNAME_LIKE =
  /(ski|cki|dzki|ska|cka|dzka|wicz|czyk|czak|ciak|niak|siak|szak|szyk|owiec|ewicz|owicz|uk|czuk|iuk)$/;

export class Lexicon {
  readonly firstNames = new Map<string, Gender>();
  readonly surnames = new Set<string>();
  readonly commonWordSurnames = new Set<string>();
  /** Lower-cased city form → canonical name. */
  readonly cityForms = new Map<string, string>();
  readonly streets = new Set<string>();
  private readonly cache = new Map<string, NameAnalysis>();
  private readonly formsCache = new Map<string, Set<string>>();

  constructor(raw: RawLexicon) {
    for (const n of raw.firstNamesM) this.firstNames.set(n.toLocaleLowerCase('pl'), 'm');
    for (const n of raw.firstNamesF)
      if (!this.firstNames.has(n.toLocaleLowerCase('pl')))
        this.firstNames.set(n.toLocaleLowerCase('pl'), 'f');
    for (const n of raw.surnames) this.surnames.add(n.toLocaleLowerCase('pl'));
    for (const n of raw.commonWordSurnames) this.commonWordSurnames.add(n.toLocaleLowerCase('pl'));
    for (const line of raw.cities) {
      const [base, ...forms] = line.split('|').map((s) => s.trim());
      if (!base) continue;
      this.cityForms.set(base.toLocaleLowerCase('pl'), base);
      if (forms.length) {
        for (const f of forms) this.cityForms.set(f.toLocaleLowerCase('pl'), base);
      } else if (!base.includes(' ')) {
        for (const f of generateForms(base, {
          gender: /a$/.test(base) ? 'f' : 'm',
          surname: false,
        })) {
          this.cityForms.set(f.toLocaleLowerCase('pl'), base);
        }
      }
    }
    for (const s of raw.streets) this.streets.add(s.toLocaleLowerCase('pl'));
  }

  /** Cached inflected forms of a name lemma (lower-cased). */
  formsOf(lemma: string, gender: Gender, surname: boolean): Set<string> {
    const k = `${lemma}|${gender}|${surname ? 1 : 0}`;
    let s = this.formsCache.get(k);
    if (!s) {
      s = new Set(generateForms(lemma, { gender, surname }).map((f) => f.toLocaleLowerCase('pl')));
      this.formsCache.set(k, s);
    }
    return s;
  }

  private cityFormsCache: Map<string, string[]> | undefined;

  /** All known forms of a city, given its base name (Wrocław → Wrocławia, Wrocławiu, …). */
  formsOfCity(base: string): string[] {
    if (!this.cityFormsCache) {
      this.cityFormsCache = new Map();
      for (const [form, b] of this.cityForms) {
        let list = this.cityFormsCache.get(b);
        if (!list) this.cityFormsCache.set(b, (list = []));
        list.push(form);
      }
    }
    return this.cityFormsCache.get(base) ?? [];
  }

  isNonName(word: string): boolean {
    const l = word.toLocaleLowerCase('pl');
    return NON_NAMES.has(l) || ADJECTIVE_NON_NAMES.has(l);
  }

  /** Analyses one capitalised word. Upper-case words (KOWALSKI) are analysed in title case. */
  analyze(word: string): NameAnalysis {
    let a = this.cache.get(word);
    if (a) return a;
    a = this.analyzeUncached(word);
    this.cache.set(word, a);
    return a;
  }

  private analyzeUncached(raw: string): NameAnalysis {
    const word = raw === raw.toUpperCase() && raw.length > 1 ? titleCase(raw) : raw;
    const lowerWord = word.toLocaleLowerCase('pl');
    if (this.isNonName(word)) return {};
    // Double-barrelled surnames: analyse each part, the result is a surname when any part is.
    if (word.includes('-')) {
      const parts = word.split('-');
      const hits = parts.map((p) => this.analyze(p));
      if (hits.some((h) => h.surname || h.first) && parts.every((p) => /^\p{Lu}/u.test(p))) {
        const g =
          hits.find((h) => h.surname)?.surname?.gender ??
          hits.find((h) => h.first)?.first?.gender ??
          'm';
        // The lemma joins the lemmas of the parts, so "Nowak-Wiśniewskiej" and "Nowak-Wiśniewska"
        // share one key and one marker.
        const lemma = parts.map((p, i) => hits[i]!.surname?.lemma ?? p).join('-');
        const fem = hits.some((h) => h.surname?.gender === 'f');
        return {
          surname: { lemma, gender: fem ? 'f' : g, commonWord: false, known: true },
        };
      }
      return {};
    }
    const result: NameAnalysis = {};
    const candidates = [
      { lemma: word, genders: ['m', 'f'] as Gender[] },
      ...lemmaCandidates(word).map((c) => ({ lemma: c.lemma, genders: c.paradigm.genders })),
    ];
    for (const c of candidates) {
      const lemmaLower = c.lemma.toLocaleLowerCase('pl');
      // First names.
      if (!result.first) {
        const g = this.firstNames.get(lemmaLower);
        if (g && c.genders.includes(g) && this.formsOf(c.lemma, g, false).has(lowerWord)) {
          result.first = { lemma: properCase(c.lemma), gender: g };
        }
      }
      // Surnames.
      if (!result.surname) {
        const hit = this.surnameLemma(c.lemma);
        if (hit && this.formsOf(hit.lemma, hit.gender, true).has(lowerWord)) result.surname = hit;
      }
    }
    if (!result.surname && !result.first) {
      // Unknown surname with a typical ending (Brzęczyszczykiewicz, Kowalczykowska).
      for (const c of candidates) {
        const l = c.lemma.toLocaleLowerCase('pl');
        if (SURNAME_LIKE.test(l) && l.length >= 5 && !this.isNonName(c.lemma)) {
          const gender: Gender = /a$/.test(l) ? 'f' : 'm';
          if (this.formsOf(c.lemma, gender, true).has(lowerWord)) {
            result.surname = {
              lemma: properCase(c.lemma),
              gender,
              commonWord: false,
              known: false,
            };
            break;
          }
        }
      }
    }
    return result;
  }

  /** Checks whether a lemma is a dictionary surname, including derived feminine forms. */
  surnameLemma(lemma: string): SurnameHit | undefined {
    const l = lemma.toLocaleLowerCase('pl');
    const lemmaP = properCase(lemma);
    if (this.surnames.has(l)) {
      const gender: Gender = /a$/.test(l) && !/(ska|cka|dzka)$/.test(l) ? 'm' : 'm';
      return { lemma: lemmaP, gender, commonWord: this.commonWordSurnames.has(l), known: true };
    }
    const fem = [
      [/(sk|ck|dzk)a$/, (s: string) => s.slice(0, -1) + 'i'],
      [/a$/, (s: string) => s.slice(0, -1) + 'y'],
      [/(owa|ewa)$/, (s: string) => s.slice(0, -3)],
      [/(ówna|anka)$/, (s: string) => s.slice(0, -4)],
    ] as const;
    for (const [re, f] of fem) {
      if (re.test(l)) {
        const masc = f(l);
        if (this.surnames.has(masc)) {
          return {
            lemma: lemmaP,
            gender: 'f',
            commonWord: this.commonWordSurnames.has(masc),
            known: true,
          };
        }
      }
    }
    return undefined;
  }

  /** Feminine use of a consonant-final surname (Anna Nowak) is indeclinable and equals the masculine lemma. */
  isIndeclinableFeminine(word: string): boolean {
    const l = word.toLocaleLowerCase('pl');
    return this.surnames.has(l) && !/[aiy]$/.test(l);
  }
}

export function titleCase(s: string): string {
  return s
    .toLocaleLowerCase('pl')
    .replace(/(^|[-\s'])(\p{L})/gu, (_, p: string, c: string) => p + c.toLocaleUpperCase('pl'));
}

function properCase(s: string): string {
  if (s === s.toUpperCase()) return titleCase(s);
  return s;
}
