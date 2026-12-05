import { loadAll } from '@anonimizator/dictionaries';
import { Lexicon } from './lexicon';
import { Engine } from './pipeline';

let engine: Promise<Engine> | undefined;

/** Loads dictionaries and builds the engine once. */
export function createEngine(): Promise<Engine> {
  engine ??= loadAll().then((raw) => new Engine(new Lexicon(raw)));
  return engine;
}
