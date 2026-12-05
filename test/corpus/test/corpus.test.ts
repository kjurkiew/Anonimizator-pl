import { describe, expect, it } from 'vitest';
import { createEngine } from '@anonimizator/core';
import { checkThresholds, evaluate } from '../src/evaluate';
import { generateCorpus } from '../src/generate';

describe('synthetic corpus', () => {
  it('is deterministic', () => {
    expect(generateCorpus(4, 1)).toEqual(generateCorpus(4, 1));
  });

  it('gold spans point at their text', () => {
    for (const d of generateCorpus(20)) {
      for (const g of d.gold) expect(d.paragraphs[g.paragraph]!.slice(g.start, g.end)).toBe(g.text);
    }
  });

  it('meets the recall and precision thresholds', async () => {
    const ev = evaluate(await createEngine(), generateCorpus());
    expect(checkThresholds(ev)).toEqual([]);
  });
});
