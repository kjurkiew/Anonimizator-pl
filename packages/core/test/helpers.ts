import { loadAll } from '@anonimizator/dictionaries';
import type { Detector } from '../src/detectors/context';
import { Lexicon } from '../src/lexicon';
import { normalize } from '../src/normalize';
import { Engine } from '../src/pipeline';
import { tokenize } from '../src/tokenize';
import type { Profile } from '../src/types';

export const emptyLexicon = new Lexicon({
  firstNamesM: [],
  firstNamesF: [],
  surnames: [],
  commonWordSurnames: [],
  cities: [],
  streets: [],
});

let lexicon: Lexicon | undefined;
export async function realLexicon(): Promise<Lexicon> {
  lexicon ??= new Lexicon(await loadAll());
  return lexicon;
}

export async function engine(): Promise<Engine> {
  return new Engine(await realLexicon());
}

/** Runs one detector and returns the matched texts with their types. */
export function run(
  det: Detector,
  text: string,
  profile: Profile = 'standard',
  lex: Lexicon = emptyLexicon,
) {
  const n = normalize(text);
  return det({ text: n.text, tokens: tokenize(n.text), lexicon: lex, profile }).map((s) => ({
    text: n.text.slice(s.start, s.end),
    type: s.type,
    confidence: s.confidence,
  }));
}

export function texts(
  det: Detector,
  text: string,
  profile: Profile = 'standard',
  lex?: Lexicon,
): string[] {
  return run(det, text, profile, lex).map((s) => s.text);
}
