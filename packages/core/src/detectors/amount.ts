import { readSpelledAmount } from './amount-words';
import { matches, type Detector, type RawSpan } from './context';

// 1 250 000,00 · 1.250.000,00 · 1250000 · 2,5
const NUM = '\\d{1,3}(?:[ .]\\d{3})+(?:,\\d{1,2})?|\\d+(?:,\\d{1,2})?';
const MULT =
  '\\s*(?:tys\\.|tysi(?:ąc|ące|ęcy)|tys(?![\\p{L}])|mln\\.?|milion(?:y|ów)?|mld\\.?|miliard(?:y|ów)?)';
const CURRENCY = '(?:zł|złotych|złote|złoty|PLN|EUR|euro|€|USD|\\$)(?![\\p{L}])';
const UNIT =
  '(?:\\s*\\/\\s*(?:t|Mg|MWh|kWh|GJ|m3|m³|ha|szt\\.?|mies\\.?|miesiąc|rok|h|km|kg|l)(?![\\p{L}\\d]))?';
const NET = '(?:\\s+(?:netto|brutto))?';

const AFTER = new RegExp(
  `(?<![\\d\\p{L},.])(${NUM})(${MULT})?\\s*(${CURRENCY})(${UNIT})(${NET})`,
  'gu',
);
const BEFORE = new RegExp(
  `(?<![\\p{L}])(PLN|EUR|USD|zł)\\s*(${NUM})(?![\\d])(${MULT})?(${UNIT})(${NET})`,
  'gu',
);
const SPELLED_LEAD = /^\s*[(,]?\s*\(?\s*słownie(?:\s+złotych)?\s*:?\s*/iu;
const SPELLED_ALONE = /(?<![\p{L}])słownie(?:\s+złotych)?\s*:\s*/giu;

function parseNumber(raw: string): number {
  let s = raw.replace(/ /g, '');
  // Dots between groups of three digits are thousand separators.
  if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(s)) s = s.replace(/\./g, '');
  return Number(s.replace(',', '.'));
}

function multiplier(raw: string | undefined): number {
  if (!raw) return 1;
  const m = raw.trim().toLocaleLowerCase('pl');
  if (m.startsWith('tys')) return 1e3;
  if (m.startsWith('mln') || m.startsWith('milion')) return 1e6;
  if (m.startsWith('mld') || m.startsWith('miliard')) return 1e9;
  return 1;
}

function currencyCode(raw: string): string {
  const c = raw.toLocaleLowerCase('pl');
  if (c === 'eur' || c === 'euro' || c === '€') return 'EUR';
  if (c === 'usd' || c === '$') return 'USD';
  return 'PLN';
}

/** One key for the same value written differently: "150 tys. zł" = "150 000,00 zł". */
export function amountKey(value: number, currency: string, unit?: string): string {
  const u = unit ? ':' + unit.replace(/[\s/.]/g, '').toLocaleLowerCase('pl') : '';
  return `AMOUNT:${Math.round(value * 100)}:${currency}${u}`;
}

/**
 * Amounts of money with a currency, rates per unit ("450 zł/t") and the amount spelled out next
 * to it ("słownie: sto pięćdziesiąt tysięcy złotych 00/100"), which shares the key of the figure.
 * Numbers without a currency, including percentages, are left alone.
 */
export const detectAmounts: Detector = ({ text }) => {
  const out: RawSpan[] = [];
  const push = (start: number, end: number, key: string, source: string) =>
    out.push({ start, end, type: 'AMOUNT', confidence: 0.92, source, key });
  const spelled = (from: number, key: string) => {
    const lead = SPELLED_LEAD.exec(text.slice(from));
    if (!lead) return;
    const start = from + lead[0].length;
    const words = readSpelledAmount(text.slice(start));
    if (words.length) push(start, start + words.length, key, 'amount-words');
  };
  for (const m of matches(AFTER, text)) {
    const value = parseNumber(m[1]!) * multiplier(m[2]);
    const key = amountKey(value, currencyCode(m[3]!), m[4]?.trim() || undefined);
    const end = m.index + m[0].length;
    push(m.index, end, key, 'amount');
    spelled(end, key);
  }
  for (const m of matches(BEFORE, text)) {
    if (out.some((s) => s.start <= m.index && m.index < s.end)) continue;
    const value = parseNumber(m[2]!) * multiplier(m[3]);
    const key = amountKey(value, currencyCode(m[1]!), m[4]?.trim() || undefined);
    const end = m.index + m[0].length;
    push(m.index, end, key, 'amount');
    spelled(end, key);
  }
  // "słownie: …" without a figure right before it.
  for (const m of matches(SPELLED_ALONE, text)) {
    const start = m.index + m[0].length;
    if (out.some((s) => s.start === start)) continue;
    const words = readSpelledAmount(text.slice(start));
    if (words.value === undefined) continue;
    push(
      start,
      start + words.length,
      amountKey(words.value, words.currency ?? 'PLN'),
      'amount-words',
    );
  }
  return out;
};
