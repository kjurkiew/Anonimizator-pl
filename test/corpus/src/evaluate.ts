import type { Category, Engine } from '@anonimizator/core';
import { CATEGORY_OF } from '@anonimizator/core';
import type { GoldDocument } from './generate';

export interface Metrics {
  tp: number;
  fp: number;
  fn: number;
  recall: number;
  precision: number;
}

export type Thresholds = Partial<
  Record<Category | 'contact', { recall: number; precision: number }>
>;

/** Detection thresholds. "contact" covers e-mail and phone. */
export const THRESHOLDS: Record<string, { recall: number; precision: number }> = {
  identifiers: { recall: 0.99, precision: 0.98 },
  contact: { recall: 0.98, precision: 0.95 },
  persons: { recall: 0.92, precision: 0.85 },
  addresses: { recall: 0.9, precision: 0.85 },
  companies: { recall: 0.85, precision: 0.8 },
};

interface Pred {
  paragraph: number;
  start: number;
  end: number;
  category: Category;
  text: string;
}

function overlaps(a: { start: number; end: number }, b: { start: number; end: number }) {
  return a.start < b.end && b.start < a.end;
}

export interface Evaluation {
  byCategory: Record<string, Metrics>;
  misses: Array<{ doc: string; category: string; text: string; context: string }>;
  falsePositives: Array<{ doc: string; category: string; text: string; context: string }>;
}

export function evaluate(engine: Engine, docs: GoldDocument[]): Evaluation {
  const counts: Record<string, { tp: number; fp: number; fn: number }> = {};
  const misses: Evaluation['misses'] = [];
  const falsePositives: Evaluation['falsePositives'] = [];
  const bump = (c: string, k: 'tp' | 'fp' | 'fn') =>
    ((counts[c] ??= { tp: 0, fp: 0, fn: 0 })[k] += 1);

  for (const doc of docs) {
    const result = engine.run([
      {
        name: doc.id,
        segments: doc.paragraphs.map((text, i) => ({ id: String(i), text })),
        warnings: [],
      },
    ]);
    const enabled = new Map(result.entities.map((e) => [e.key, e]));
    const preds: Pred[] = [];
    result.documents[0]!.segments.forEach((seg, paragraph) => {
      for (const s of seg.spans) {
        const e = enabled.get(s.key!);
        if (!e?.enabled) continue;
        preds.push({
          paragraph,
          start: s.start,
          end: s.end,
          category: CATEGORY_OF[e.type],
          text: s.text,
        });
      }
    });
    for (const g of doc.gold) {
      const hit = preds.some(
        (p) => p.paragraph === g.paragraph && p.category === g.category && overlaps(p, g),
      );
      bump(g.category, hit ? 'tp' : 'fn');
      if (!hit)
        misses.push({
          doc: doc.id,
          category: g.category,
          text: g.text,
          context: doc.paragraphs[g.paragraph]!,
        });
    }
    for (const p of preds) {
      const ok = doc.gold.some(
        (g) => g.paragraph === p.paragraph && g.category === p.category && overlaps(p, g),
      );
      if (!ok) {
        bump(p.category, 'fp');
        falsePositives.push({
          doc: doc.id,
          category: p.category,
          text: p.text,
          context: doc.paragraphs[p.paragraph]!,
        });
      }
    }
  }
  const byCategory: Record<string, Metrics> = {};
  for (const [c, v] of Object.entries(counts)) {
    byCategory[c] = {
      ...v,
      recall: v.tp + v.fn ? v.tp / (v.tp + v.fn) : 1,
      precision: v.tp + v.fp ? v.tp / (v.tp + v.fp) : 1,
    };
  }
  return { byCategory, misses, falsePositives };
}

/** Returns a list of failed thresholds. */
export function checkThresholds(ev: Evaluation): string[] {
  const failed: string[] = [];
  for (const [c, t] of Object.entries(THRESHOLDS)) {
    const m = ev.byCategory[c];
    if (!m) {
      failed.push(`${c}: no data`);
      continue;
    }
    if (m.recall < t.recall) failed.push(`${c}: recall ${m.recall.toFixed(3)} < ${t.recall}`);
    if (m.precision < t.precision)
      failed.push(`${c}: precision ${m.precision.toFixed(3)} < ${t.precision}`);
  }
  return failed;
}
