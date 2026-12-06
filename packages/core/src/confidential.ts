import type { ConfidentialMark } from './types';

const PHRASES =
  /(?<![\p{L}])(?:ściśle\s+poufn\p{L}*|informacj\p{L}*\s+poufn\p{L}*|poufn(?:e|y|a|ych|ego|ej|ym|ymi)|tajemnic\p{L}*\s+przedsiębiorstwa|klauzul\p{L}*\s+poufności|umow\p{L}*\s+o\s+zachowaniu\s+poufności|zachowani\p{L}*\s+poufnego\s+charakteru|nie\s+mogą\s+być\s+udostępniane|confidential|non-disclosure)(?![\p{L}])/giu;
// Upper case only, so "nda" inside other words or text is not taken.
const NDA = /(?<![\p{L}])NDA(?![\p{L}])/gu;

/**
 * Finds markings that a document may fall under a confidentiality agreement or a trade secret
 * clause. Nothing is replaced: anonymisation does not lift such an obligation, so the UI warns.
 */
export function findConfidential(
  text: string,
): Array<{ start: number; end: number; text: string }> {
  const out: Array<{ start: number; end: number; text: string }> = [];
  for (const re of [PHRASES, NDA]) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)))
      out.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Markings in the segments of a document and in its file name (paragraph 0). */
export function scanDocument(
  name: string,
  segments: Array<{ id: string; text: string }>,
): ConfidentialMark[] {
  const marks: ConfidentialMark[] = findConfidential(name.replace(/[_-]+/g, ' ')).map((m) => ({
    ...m,
    text: name.slice(m.start, m.end),
    paragraph: 0,
  }));
  segments.forEach((seg, i) => {
    for (const m of findConfidential(seg.text))
      marks.push({ ...m, segmentId: seg.id, paragraph: i + 1 });
  });
  return marks;
}
