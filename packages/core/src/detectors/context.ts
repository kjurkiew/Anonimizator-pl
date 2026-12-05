import type { EntityType, Profile } from '../types';
import type { Lexicon } from '../lexicon';
import type { Token } from '../tokenize';

export interface RawSpan {
  start: number;
  end: number;
  type: EntityType;
  confidence: number;
  source: string;
  key?: string;
  /** Extra forms used for propagation (e.g. a company name without its legal form). */
  forms?: string[];
  /** Lemma information for persons. */
  person?: { first?: string; surname?: string; gender?: 'm' | 'f' };
}

export interface DetectContext {
  text: string;
  tokens: Token[];
  lexicon: Lexicon;
  profile: Profile;
  /**
   * Text of the segments just before this one (e.g. the label cell of a table row), joined with
   * newlines. Detectors use it as extra left context for matches near the start of the segment.
   */
  lead?: string;
}

export type Detector = (ctx: DetectContext) => RawSpan[];

/** Text of up to `chars` characters before `index`, lower-cased. */
export function before(text: string, index: number, chars = 30): string {
  return text.slice(Math.max(0, index - chars), index).toLocaleLowerCase('pl');
}

/**
 * Like {@link before}, but continues into the preceding segments when the match sits near the
 * start of this one. A table cell with "DW 8492K" then sees its row label "Tablica rejestracyjna".
 */
export function leftContext(ctx: DetectContext, index: number, chars = 30): string {
  if (index >= chars || !ctx.lead) return before(ctx.text, index, chars);
  const joined = ctx.lead + '\n' + ctx.text.slice(0, index);
  return joined.slice(Math.max(0, joined.length - chars)).toLocaleLowerCase('pl');
}

export function after(text: string, index: number, chars = 30): string {
  return text.slice(index, index + chars).toLocaleLowerCase('pl');
}

/** Runs a global regex and yields matches. */
export function* matches(re: RegExp, text: string): Generator<RegExpExecArray> {
  const r = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  let m: RegExpExecArray | null;
  while ((m = r.exec(text))) {
    yield m;
    if (m[0].length === 0) r.lastIndex++;
  }
}
