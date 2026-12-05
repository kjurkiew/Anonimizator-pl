/**
 * Text normalisation that keeps a mapping back to the original string.
 * Detectors run on the normalised text; spans are mapped back before replacement.
 */
export interface NormalizedText {
  text: string;
  /** For each index in `text`, the index of the first original UTF-16 unit it came from. */
  starts: Int32Array;
  /** For each index in `text`, the index just past the original units it came from. */
  ends: Int32Array;
  original: string;
}

const LIGATURES: Record<string, string> = {
  ﬀ: 'ff',
  ﬁ: 'fi',
  ﬂ: 'fl',
  ﬃ: 'ffi',
  ﬄ: 'ffl',
  ﬅ: 'st',
  ﬆ: 'st',
};

const SPACES = /[\u00A0\u2000-\u200A\u202F\u205F\u3000]/;
const DASHES = /[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/;
const DROP = /\u00AD|\u200B|\u200C|\u200D|\u2060|\uFEFF/;

export function normalize(original: string): NormalizedText {
  const out: string[] = [];
  const starts: number[] = [];
  const ends: number[] = [];
  // Walk by grapheme-ish units: a base code point followed by combining marks, so NFC can compose them.
  let i = 0;
  while (i < original.length) {
    const cp = original.codePointAt(i)!;
    let j = i + (cp > 0xffff ? 2 : 1);
    while (j < original.length && /\p{M}/u.test(original[j]!)) j++;
    const unit = original.slice(i, j);
    let mapped: string;
    if (DROP.test(unit)) mapped = '';
    else if (SPACES.test(unit)) mapped = ' ';
    else if (DASHES.test(unit)) mapped = '-';
    else if (unit === '\u2018' || unit === '\u2019' || unit === '\u201B') mapped = "'";
    else if (LIGATURES[unit]) mapped = LIGATURES[unit]!;
    else mapped = unit.normalize('NFC');
    for (let k = 0; k < mapped.length; k++) {
      out.push(mapped[k]!);
      starts.push(i);
      ends.push(j);
    }
    i = j;
  }
  return {
    text: out.join(''),
    starts: Int32Array.from(starts),
    ends: Int32Array.from(ends),
    original,
  };
}

/** Maps a [start, end) range in normalised text back to the original string. */
export function toOriginal(n: NormalizedText, start: number, end: number): [number, number] {
  if (n.text.length === 0) return [0, 0];
  const s = start < n.starts.length ? n.starts[start]! : n.original.length;
  const e = end - 1 < n.ends.length && end > 0 ? n.ends[end - 1]! : s;
  return [s, Math.max(s, e)];
}
