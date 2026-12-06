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

  // Metrics count any overlap as a hit, so a code replaced only in part ("[ZDROWIE_1].0") would
  // still pass them. Check the output for a decimal tail left after a tag.
  it('leaves no decimal tail after a replaced value', async () => {
    const engine = await createEngine();
    for (const d of generateCorpus()) {
      const result = engine.run([
        {
          name: d.id,
          segments: d.paragraphs.map((text, i) => ({ id: String(i), text })),
          warnings: [],
        },
      ]);
      for (const seg of result.documents[0]!.segments) expect(seg.output).not.toMatch(/\]\.\d/);
    }
  });

  it('meets the recall and precision thresholds', async () => {
    const ev = evaluate(await createEngine(), generateCorpus());
    expect(checkThresholds(ev)).toEqual([]);
  });
});
