import type { Lexicon } from '../lexicon';
import { leftContext, matches, type DetectContext, type Detector, type RawSpan } from './context';

/** A parcel number: 123, 123/4, 123/45. */
const NUM = '\\d{1,5}(?:\\/\\d{1,4})?';
const NUM_AT = new RegExp(`${NUM}(?![\\d\\p{L}]|[.,]\\d)`, 'uy');
// Between list items: "12/3, 12/4 i 15", "12/3 oraz 12/4", range "123/1–123/5".
const LIST_SEP = /\s*(?:,|;|\s(?:i|oraz|lub))\s*/uy;
const RANGE_SEP = /\s*[–-]\s*/uy;

/**
 * Words that announce parcel numbers: "dz.", "dz. nr", "dz. ewid.", "działka (ewidencyjna) nr",
 * "działki nr", "nr ewid.", "nr ewidencyjny", "numer działki".
 */
const TRIGGER = new RegExp(
  '(?<![\\p{L}])(?:' +
    [
      'dz\\.\\s*ewid\\.',
      'dz\\.',
      'dział(?:ek|[kc]\\p{L}*)(?:\\s+ewidencyjn\\p{L}*)?',
      'nr\\.?\\s+ewid(?:\\.|encyjn\\p{L}*)(?:\\s+dział(?:ek|[kc]\\p{L}*))?',
      'numer\\p{L}*\\s+ewidencyjn\\p{L}*(?:\\s+dział(?:ek|[kc]\\p{L}*))?',
      '(?:nr|numer\\p{L}*)\\.?\\s+dział(?:ek|[kc]\\p{L}*)(?:\\s+ewidencyjn\\p{L}*)?',
    ].join('|') +
    ')(?:\\s+(?:o\\s+)?(?:nr|numer\\p{L}*)\\.?)?\\s*:?\\s*',
  'giu',
);

/** The label cell of a table row: "Nr działki", "Działka ewidencyjna", "dz. nr". */
const LABEL_CELL =
  /(?:dział(?:ek|[kc]\p{L}*)|dz\.(?:\s*ewid\.)?|ewid(?:\.|encyjn\p{L}*))(?:\s+(?:ewidencyjn\p{L}*|nr|numer\p{L}*)\.?)*\s*:?\s*$/u;

/** Parcel identifier from the land register (TERYT): 141201_1.0001.123/4, 141201_1.0001.AR_3.123/4. */
const TERYT_ID =
  /(?<![\d\p{L}])\d{6}_\d\.\d{4}\.(?:AR_\d{1,3}\.)?\d{1,5}(?:\/\d{1,4})?(?![\d\p{L}/])/gu;

function numberAt(text: string, pos: number): RegExpExecArray | null {
  NUM_AT.lastIndex = pos;
  return NUM_AT.exec(text);
}

/** Reads "12/3, 12/4 i 15" or "123/1–123/5" from `from`; each number is its own span. */
function readList(text: string, from: number, out: RawSpan[], source: string): void {
  let pos = from;
  for (let m = numberAt(text, pos); m;) {
    out.push({ start: pos, end: pos + m[0].length, type: 'PARCEL', confidence: 0.93, source });
    pos += m[0].length;
    m = null;
    for (const sep of [RANGE_SEP, LIST_SEP]) {
      sep.lastIndex = pos;
      const s = sep.exec(text);
      const next = s ? numberAt(text, pos + s[0].length) : null;
      if (s && next) {
        pos += s[0].length;
        m = next;
        break;
      }
    }
  }
}

export const detectParcels: Detector = (ctx) => {
  const { text } = ctx;
  const out: RawSpan[] = [];
  for (const m of matches(TERYT_ID, text)) {
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'PARCEL',
      confidence: 0.97,
      source: 'parcel-teryt',
    });
  }
  for (const m of matches(TRIGGER, text)) readList(text, m.index + m[0].length, out, 'parcel');
  // A table cell with numbers only, after a label cell.
  const first = /^\s*/.exec(text)![0].length;
  if (ctx.lead && LABEL_CELL.test(leftContext(ctx, 0, 40).trimEnd()))
    readList(text, first, out, 'parcel-table');
  return dedupe(out);
};

const PRECINCT_TRIGGER =
  /(?<![\p{L}])(?:obręb\p{L}*|obr\.)(?:\s+ewidencyjn\p{L}*)?(?:\s+(?:nr|numer)\.?)?\s*:?\s*/giu;
// Capitalised words after "obręb" that start a new item rather than continue the name.
const STOP =
  /^(?:Gmin\p{L}*|Powiat\p{L}*|Województw\p{L}*|Arkusz\p{L}*|AM|Działk\p{L}*|Dz|Nr|Jednostk\p{L}*)$/u;

function cityKey(lexicon: Lexicon, name: string): { base?: string; forms: string[] } {
  const base = lexicon.cityForms.get(name.toLocaleLowerCase('pl'));
  if (!base) return { forms: [] };
  return {
    base,
    forms: lexicon
      .formsOfCity(base)
      .map((f) =>
        f.replace(/(^|[\s-])(\p{L})/gu, (_, p: string, c: string) => p + c.toLocaleUpperCase('pl')),
      ),
  };
}

export const detectPrecincts: Detector = (ctx: DetectContext) => {
  const { text, lexicon } = ctx;
  const out: RawSpan[] = [];
  for (const m of matches(PRECINCT_TRIGGER, text)) {
    const from = m.index + m[0].length;
    const rest = text.slice(from);
    const code = /^\d{4}(?![\d\p{L}])/u.exec(rest);
    if (code) {
      out.push({
        start: from,
        end: from + 4,
        type: 'PRECINCT',
        confidence: 0.93,
        source: 'precinct-code',
      });
      continue;
    }
    const words: string[] = [];
    const wordRe = /(\p{Lu}[\p{L}-]*)(\s+|$|(?=[^\p{L}]))/uy;
    let pos = 0;
    let end = 0;
    while (words.length < 3) {
      wordRe.lastIndex = pos;
      const w = wordRe.exec(rest);
      if (!w || STOP.test(w[1]!)) break;
      words.push(w[1]!);
      end = pos + w[1]!.length;
      pos += w[0].length;
    }
    if (!words.length) continue;
    // Prefer the longest prefix that the dictionary knows ("Nowej Wsi Gmina…" → "Nowej Wsi").
    let name = words.join(' ');
    let known = cityKey(lexicon, name);
    for (let n = words.length - 1; n >= 1 && !known.base; n--) {
      const shorter = words.slice(0, n).join(' ');
      const k = cityKey(lexicon, shorter);
      if (k.base) {
        name = shorter;
        known = k;
        end = rest.indexOf(shorter) + shorter.length;
      }
    }
    out.push({
      start: from,
      end: from + end,
      type: 'PRECINCT',
      confidence: known.base ? 0.93 : 0.88,
      source: 'precinct-name',
      // Same key as the village of that name, so "obręb Nowa Wieś" and "w Nowej Wsi" share a tag.
      key: 'CITY:' + (known.base ?? name).toLocaleLowerCase('pl'),
      forms: known.forms,
    });
  }
  // Map sheet: "AM-3", "ark. mapy 3", "arkusz mapy nr 12".
  for (const m of matches(/(?<![\p{L}\d])AM-\d{1,3}(?!\d)/gu, text)) {
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'PRECINCT',
      confidence: 0.9,
      source: 'map-sheet',
    });
  }
  for (const m of matches(
    /(?<![\p{L}])ark(?:\.|usz\p{L}*)\s+mapy\s+(?:(?:nr|numer)\.?\s*)?(\d{1,3})(?![\d\p{L}])/giu,
    text,
  )) {
    const start = m.index + m[0].length - m[1]!.length;
    out.push({
      start,
      end: start + m[1]!.length,
      type: 'PRECINCT',
      confidence: 0.9,
      source: 'map-sheet',
    });
  }
  return out;
};

function dedupe(spans: RawSpan[]): RawSpan[] {
  const seen = new Set<string>();
  return spans.filter((s) => {
    const k = `${s.start}:${s.end}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
