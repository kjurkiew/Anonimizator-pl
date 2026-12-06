import { leftContext, matches, type Detector, type RawSpan } from './context';

const UP = 'A-ZĄĆĘŁŃÓŚŹŻ';

/**
 * Office reference in the JRWA style: prefix of the unit, class symbol, case number, year and
 * optional initials. "RI.6733.5.2025", "WOŚ-II.6220.12.2024.AB", "GKN.6621.1.2026.JK".
 */
const JRWA = new RegExp(
  `(?<![\\p{L}\\d.-])[${UP}]{1,6}(?:-[${UP}\\d]{1,5})*(?:\\.[IVX]{1,4})?\\.\\d{3,4}\\.\\d{1,6}(?:\\.\\d{1,3})?\\.(?:19|20)\\d{2}(?:\\.[${UP}]{1,4})?(?![\\p{L}\\d])`,
  'gu',
);

// "decyzja nr", "umowy dzierżawy nr", "umowa o przyłączenie nr", "warunków przyłączenia nr".
const DOC_WORDS = '(?:decyzj|postanowieni|umow|wnios(?:ek|k)|aneks|warunk\\p{L}*\\s+przyłączeni)';
const WITH_NR = new RegExp(
  `(?<![\\p{L}])${DOC_WORDS}\\p{L}*(?:\\s+(?:o\\s+\\p{L}+|\\p{L}+)){0,2}?\\s+(?:nr|numer)\\.?\\s*:?\\s*`,
  'giu',
);
// "znak:", "znak sprawy", "nasz znak", "Wasz znak", "nr wniosku", "numer umowy".
const LABELS =
  '(?:(?:nasz|wasz)\\p{L}*\\s+znak|znak(?:\\s+sprawy|\\s+pisma)?|(?:nr|numer\\p{L}*)\\.?\\s+(?:wniosku|umowy|decyzji|sprawy|postanowienia))';
const LABELLED = new RegExp(`(?<![\\p{L}])${LABELS}\\s*:?\\s*`, 'giu');
const LABEL_CELL = new RegExp(
  `(?:${LABELS}|${DOC_WORDS}\\p{L}*\\s+(?:nr|numer))\\.?\\s*:?\\s*$`,
  'iu',
);

const TOKEN = /[\p{L}\d][\p{L}\d./_-]*/uy;

/** Reads one reference token at `from`; it must contain a digit. */
function tokenAt(text: string, from: number): [number, number] | undefined {
  TOKEN.lastIndex = from;
  const m = TOKEN.exec(text);
  if (!m) return undefined;
  let value = m[0];
  while (/[./_-]$/.test(value)) value = value.slice(0, -1);
  if (!/\d/.test(value) || value.length > 40) return undefined;
  // A date right after the label ("umowa nr z dnia 1.02.2025") is not a number of the document.
  if (/^\d{1,2}\.\d{1,2}\.\d{4}$/.test(value)) return undefined;
  return [from, from + value.length];
}

/**
 * Office references, decision numbers and numbers of contracts and applications. JRWA-style
 * references are found without a label; other numbers only after one. Court case numbers are
 * left to the case-number detector.
 */
export const detectReferences: Detector = (ctx) => {
  const { text } = ctx;
  const out: RawSpan[] = [];
  const labelled = new Set<number>();
  const take = (from: number, source: string) => {
    const t = tokenAt(text, from);
    if (!t) return;
    labelled.add(t[0]);
    out.push({ start: t[0], end: t[1], type: 'REFERENCE', confidence: 0.95, source });
  };
  for (const m of matches(WITH_NR, text)) take(m.index + m[0].length, 'reference-label');
  for (const m of matches(LABELLED, text)) take(m.index + m[0].length, 'reference-label');
  if (ctx.lead && LABEL_CELL.test(leftContext(ctx, 0, 40).trimEnd()))
    take(/^\s*/.exec(text)![0].length, 'reference-table');
  for (const m of matches(JRWA, text)) {
    if (labelled.has(m.index)) continue;
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'REFERENCE',
      confidence: 0.85,
      source: 'reference-jrwa',
    });
  }
  return out;
};
