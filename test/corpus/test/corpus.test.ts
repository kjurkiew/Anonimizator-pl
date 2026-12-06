import { describe, expect, it } from 'vitest';
import { AI_CHAT_PRESET, createEngine } from '@anonimizator/core';
import { checkThresholds, evaluate, PROJECT_THRESHOLDS, TYPE_ROWS } from '../src/evaluate';
import { generateCorpus, generateProjectCorpus, numberWords } from '../src/generate';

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

describe('project documents corpus', () => {
  const run = async (opts = AI_CHAT_PRESET) => {
    const engine = await createEngine();
    return generateProjectCorpus().map((d) => ({
      d,
      r: engine.run(
        [
          {
            name: `${d.kind}.docx`,
            segments: d.paragraphs.map((text, i) => ({ id: String(i), text })),
            warnings: [],
          },
        ],
        opts,
      ),
    }));
  };

  it('is deterministic and its gold spans point at their text', () => {
    expect(generateProjectCorpus(5, 1)).toEqual(generateProjectCorpus(5, 1));
    for (const d of generateProjectCorpus()) {
      for (const g of d.gold) expect(d.paragraphs[g.paragraph]!.slice(g.start, g.end)).toBe(g.text);
    }
  });

  it('spells numbers the way contracts do', () => {
    expect(numberWords(150000)).toBe('sto pięćdziesiąt tysięcy');
    expect(numberWords(1537500)).toBe('milion pięćset trzydzieści siedem tysięcy pięćset');
    expect(numberWords(22000)).toBe('dwadzieścia dwa tysiące');
  });

  it('meets the thresholds with the AI chat preset', async () => {
    const ev = evaluate(await createEngine(), generateProjectCorpus(), AI_CHAT_PRESET, TYPE_ROWS);
    expect(checkThresholds(ev, PROJECT_THRESHOLDS)).toEqual([]);
  });

  it('warns about confidentiality only in tenders marked as trade secret', async () => {
    for (const { d, r } of await run()) {
      expect(r.report.confidential > 0, d.id).toBe(d.kind === 'oferta-tajemnica');
    }
  });

  it('leaves no residue and keeps percentages and power', async () => {
    for (const { d, r } of await run()) {
      expect(r.documents[0]!.leaks, d.id).toEqual([]);
      const out = r.documents[0]!.segments.map((s) => s.output).join('\n');
      expect(out).not.toMatch(/\]\.\d/);
      if (/10%|5%|0,2%/.test(d.paragraphs.join(' '))) expect(out).toMatch(/\d%/);
      if (d.paragraphs.join(' ').includes('MWe')) expect(out).toContain('MWe');
    }
  });

  it('keeps amounts in the standard profile', async () => {
    for (const { r } of await run({})) {
      expect(r.entities.filter((e) => e.type === 'AMOUNT' && e.enabled)).toEqual([]);
    }
  });
});
