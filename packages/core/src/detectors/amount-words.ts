/** Polish numerals spelled out in contracts: "sto pięćdziesiąt tysięcy złotych 00/100". */

const UNITS: Record<string, number> = {
  zero: 0,
  jeden: 1,
  jedna: 1,
  jedno: 1,
  dwa: 2,
  dwie: 2,
  trzy: 3,
  cztery: 4,
  pięć: 5,
  sześć: 6,
  siedem: 7,
  osiem: 8,
  dziewięć: 9,
  dziesięć: 10,
  jedenaście: 11,
  dwanaście: 12,
  trzynaście: 13,
  czternaście: 14,
  piętnaście: 15,
  szesnaście: 16,
  siedemnaście: 17,
  osiemnaście: 18,
  dziewiętnaście: 19,
  dwadzieścia: 20,
  trzydzieści: 30,
  czterdzieści: 40,
  pięćdziesiąt: 50,
  sześćdziesiąt: 60,
  siedemdziesiąt: 70,
  osiemdziesiąt: 80,
  dziewięćdziesiąt: 90,
  sto: 100,
  dwieście: 200,
  trzysta: 300,
  czterysta: 400,
  pięćset: 500,
  sześćset: 600,
  siedemset: 700,
  osiemset: 800,
  dziewięćset: 900,
};

const SCALES: Array<[RegExp, number]> = [
  [/^tysi(?:ąc|ące|ęcy)$/, 1e3],
  [/^milion(?:y|ów)?$/, 1e6],
  [/^miliard(?:y|ów)?$/, 1e9],
];

const MAIN_CURRENCY = /^(?:złot(?:y|e|ych)|zł|pln|euro|eur|usd|dolar(?:y|ów)?)$/;
const MINOR = /^(?:grosz(?:y|e)?|gr|eurocent(?:y|ów)?|cent(?:y|ów)?)$/;
const FILLER = /^(?:i|oraz)$/;
const FRACTION = /^\d{2}\/100$/;

export interface SpelledAmount {
  /** Length of the matched text from the start of the input. */
  length: number;
  /** Value in the main unit, e.g. 150000.5, or undefined when no numeral was read. */
  value?: number;
  currency?: 'PLN' | 'EUR' | 'USD';
}

function currencyOf(word: string): SpelledAmount['currency'] {
  if (/^(?:euro|eur)$/.test(word)) return 'EUR';
  if (/^(?:usd|dolar)/.test(word)) return 'USD';
  return 'PLN';
}

/**
 * Reads a spelled-out amount from the start of `text`. Stops at the first word that is not a
 * numeral, a scale, a currency or a fraction such as "00/100".
 */
export function readSpelledAmount(text: string): SpelledAmount {
  const word = /([\p{L}]+|\d{2}\/100)([\s,]*)/uy;
  let pos = 0;
  let length = 0;
  let total = 0;
  let group = 0;
  let main: number | undefined;
  let minor = 0;
  let seen = false;
  let currency: SpelledAmount['currency'];
  for (;;) {
    word.lastIndex = pos;
    const m = word.exec(text);
    if (!m) break;
    const w = m[1]!.toLocaleLowerCase('pl');
    const scale = SCALES.find(([re]) => re.test(w));
    if (w in UNITS) {
      group += UNITS[w]!;
      seen = true;
    } else if (scale) {
      total += (group || 1) * scale[1];
      group = 0;
      seen = true;
    } else if (MAIN_CURRENCY.test(w)) {
      currency ??= currencyOf(w);
      if (main === undefined) {
        main = total + group;
        total = 0;
        group = 0;
      }
    } else if (MINOR.test(w)) {
      minor = total + group;
      total = 0;
      group = 0;
    } else if (FRACTION.test(w)) {
      minor = Number(w.slice(0, 2));
    } else if (FILLER.test(w)) {
      pos += m[0].length;
      continue;
    } else break;
    length = pos + m[1]!.length;
    pos += m[0].length;
  }
  if (!seen) return { length };
  const whole = main ?? total + group;
  return { length, value: whole + minor / 100, currency };
}
