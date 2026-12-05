import { matches, type Detector, type RawSpan } from './context';

const LEGAL_FORM =
  '(?:sp\\.\\s?z\\s?o\\.\\s?o\\.(?:\\s?sp\\.\\s?k\\.)?|spółk[aięą]\\s+z\\s+ograniczoną\\s+odpowiedzialnością(?:\\s+sp(?:\\.|ółka)\\s?k(?:\\.|omandytowa))?|' +
  'S\\.A\\.|(?<=\\s)SA(?![\\p{L}])|spółk[aięą]\\s+akcyjn[aąej]{1,2}|sp\\.\\s?k\\.|sp\\.\\s?j\\.|sp\\.\\s?p\\.|S\\.K\\.A\\.|P\\.S\\.A\\.|' +
  'spółk[aięą]\\s+komandytow[aąej]{1,2}|spółk[aięą]\\s+jawn[aąej]{1,2}|spółk[aięą]\\s+partnersk[aąiej]{1,3}|' +
  'prost[aąej]{1,2}\\s+spółk[aięą]\\s+akcyjn[aąej]{1,2}|Sp\\.\\s?z\\s?o\\.\\s?o\\.(?:\\s?Sp\\.\\s?k\\.)?|Sp\\.\\s?k\\.|Sp\\.\\s?j\\.)';

const LEGAL_RE = new RegExp(LEGAL_FORM, 'giu');
const PREFIX_RE =
  /(?<![\p{L}])(?:P\.?P\.?H\.?U\.?|P\.?H\.?U\.?|F\.?H\.?U\.?|P\.?H\.?|Z\.?P\.?H\.?U\.?|Przedsiębiorstwo\s+(?:Handlowo-Usługowe|Produkcyjno-Handlowe|Usługowe|Handlowe)|Firma\s+(?:Handlowa|Usługowa|Handlowo-Usługowa))\s+(„[^”]{1,60}”|"[^"]{1,60}"|(?:\p{Lu}[\p{L}0-9&'-]*)(?:\s+\p{Lu}[\p{L}0-9&'-]*){0,4})/gu;

const STOP_BEFORE = new Set([
  'spółka',
  'spółki',
  'spółce',
  'spółkę',
  'spółką',
  'firma',
  'firmy',
  'firmą',
  'pozwana',
  'pozwany',
  'powód',
  'powódka',
  'przez',
  'od',
  'do',
  'z',
  'ze',
  'w',
  'we',
  'na',
  'dla',
  'i',
  'oraz',
  'a',
  'o',
  'że',
  'wobec',
  'między',
  'pomiędzy',
]);

/** Walks back from the legal form over the company name: capitalised words, numbers, quotes and connectors. */
function nameStart(text: string, formStart: number): number {
  let i = formStart;
  // Quoted name immediately before the legal form.
  const quoted = /(?:„[^”]{1,80}”|"[^"]{1,80}")\s*,?\s*$/.exec(
    text.slice(Math.max(0, formStart - 90), formStart),
  );
  if (quoted) return formStart - quoted[0].length;
  let words = 0;
  let start = formStart;
  const re = /([\p{L}0-9&.'+-]+)\s*$/u;
  while (words < 6) {
    const chunk = text.slice(Math.max(0, i - 60), i);
    const m = re.exec(chunk);
    if (!m) break;
    const w = m[1]!;
    const lower = w.toLocaleLowerCase('pl');
    if (STOP_BEFORE.has(lower)) break;
    const ok = /^[\p{Lu}0-9&]/u.test(w) || (words > 0 && /^(?:i|and|&|de|von|van)$/i.test(w));
    if (!ok) break;
    const wStart = i - (chunk.length - m.index);
    // Do not cross sentence punctuation.
    if (/[.!?;:,]\s*$/.test(text.slice(Math.max(0, wStart - 2), wStart)) && words > 0) {
      start = wStart;
      break;
    }
    start = wStart;
    i = wStart;
    words++;
  }
  return start;
}

const ORG_RE =
  /(?<![\p{L}])(?:Fundacj[aię]|Spółdzielni[aię]|Stowarzyszeni[eau])\s+(„[^”]{1,60}”|"[^"]{1,60}"|(?:\p{Lu}[\p{L}0-9&'-]*)(?:\s+(?:\p{Lu}[\p{L}0-9&'-]*|i|na|dla|im\.))*(?:\s+\p{Lu}[\p{L}0-9&'-]*)?)/gu;

// A business name given after "pod firmą" / "pod nazwą", e.g. a sole trader's „JK Consulting Jan Kowalski”.
// The whole quoted name is one company, so the owner's name inside it does not leave the brand behind.
const TRADE_NAME_RE =
  /(?<![\p{L}])(?:pod\s+(?:firmą|nazwą)|nazwa\s+firmy|firma\s+handlowa)\s*:?\s*(„[^”]{2,80}”|"[^"]{2,80}")/giu;

export const detectCompanies: Detector = ({ text }) => {
  const out: RawSpan[] = [];
  for (const m of matches(TRADE_NAME_RE, text)) {
    const start = m.index + m[0].length - m[1]!.length;
    const bare = m[1]!.slice(1, -1).trim();
    out.push({
      start,
      end: start + m[1]!.length,
      type: 'COMPANY',
      confidence: 0.92,
      source: 'trade-name',
      forms: bare.length >= 4 ? [bare] : [],
      key: 'COMPANY:' + bare.toLocaleLowerCase('pl'),
    });
  }
  for (const m of matches(ORG_RE, text)) {
    let value = m[0];
    // Do not end on a joining word.
    value = value.replace(/\s+(?:i|na|w|dla|im\.)$/u, '');
    const bare = m[1]!.replace(/^[„"]|[”"]$/g, '').trim();
    out.push({
      start: m.index,
      end: m.index + value.length,
      type: 'COMPANY',
      confidence: 0.86,
      source: 'organisation',
      forms: bare.length >= 4 && /\s/.test(bare) ? [bare] : [],
      key: 'COMPANY:' + bare.toLocaleLowerCase('pl'),
    });
  }
  for (const m of matches(LEGAL_RE, text)) {
    const s = nameStart(text, m.index);
    if (s >= m.index) continue;
    const name = text.slice(s, m.index).replace(/[\s,]+$/, '');
    if (!/\p{L}/u.test(name)) continue;
    const bare = name.replace(/^[„"]|[”"]$/g, '').trim();
    out.push({
      start: s,
      end: m.index + m[0].length,
      type: 'COMPANY',
      confidence: 0.92,
      source: 'legal-form',
      forms:
        bare.length >= 3 && /\p{Lu}/u.test(bare) && bare.includes(' ')
          ? [bare]
          : bare.length >= 4
            ? [bare]
            : [],
      key: 'COMPANY:' + bare.toLocaleLowerCase('pl'),
    });
  }
  for (const m of matches(PREFIX_RE, text)) {
    const bare = m[1]!.replace(/^[„"]|[”"]$/g, '').trim();
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'COMPANY',
      confidence: 0.88,
      source: 'business-prefix',
      forms: bare.length >= 4 ? [bare] : [],
      key: 'COMPANY:' + bare.toLocaleLowerCase('pl'),
    });
  }
  return out;
};
