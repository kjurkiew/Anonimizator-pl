import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AI_CHAT_PRESET, createEngine } from '@anonimizator/core';
import {
  checkThresholds,
  evaluate,
  PROJECT_THRESHOLDS,
  THRESHOLDS,
  TYPE_ROWS,
  type Evaluation,
} from './evaluate';
import { generateCorpus, generateProjectCorpus } from './generate';

const here = dirname(fileURLToPath(import.meta.url));
const cmd = process.argv[2] ?? 'evaluate';
const docs = generateCorpus();
const projects = generateProjectCorpus();

if (cmd === 'generate') {
  const out = join(here, '..', 'out');
  mkdirSync(out, { recursive: true });
  for (const d of [...docs, ...projects]) {
    writeFileSync(join(out, `${d.id}.txt`), d.paragraphs.join('\n'));
    writeFileSync(join(out, `${d.id}.gold.json`), JSON.stringify(d.gold, null, 2));
  }
  console.log(`Written ${docs.length + projects.length} documents to ${out}`);
} else {
  const engine = await createEngine();
  const report = (
    title: string,
    ev: Evaluation,
    thresholds: Record<string, { recall: number; precision: number }>,
  ) => {
    const rows = Object.entries(ev.byCategory)
      .sort()
      .map(([c, m]) => {
        const t = thresholds[c];
        return `| ${c} | ${m.tp} | ${m.fn} | ${m.fp} | ${m.recall.toFixed(3)} | ${m.precision.toFixed(3)} | ${t ? `${t.recall} / ${t.precision}` : '-'} |`;
      });
    const table = [
      '| Kategoria | TP | FN | FP | Recall | Precision | Próg R / P |',
      '|---|---|---|---|---|---|---|',
      ...rows,
    ].join('\n');
    console.log(`\n${title}\n\n${table}`);
    for (const m of ev.misses.slice(0, 15))
      console.log(`MISS ${m.category}: "${m.text}" in: ${m.context}`);
    for (const m of ev.falsePositives.slice(0, 15))
      console.log(`FP   ${m.category}: "${m.text}" in: ${m.context}`);
    if (process.env.GITHUB_STEP_SUMMARY)
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## ${title}\n\n${table}\n`);
    return checkThresholds(ev, thresholds);
  };
  const failed = [
    ...report(`Korpus syntetyczny (${docs.length} dokumentów)`, evaluate(engine, docs), THRESHOLDS),
    ...report(
      `Dokumenty inwestycji, ustawienie „Do czatu AI” (${projects.length} dokumentów)`,
      evaluate(engine, projects, AI_CHAT_PRESET, TYPE_ROWS),
      PROJECT_THRESHOLDS,
    ).map((f) => `project ${f}`),
  ];
  if (failed.length) {
    console.error('Thresholds not met:\n' + failed.join('\n'));
    process.exit(1);
  }
  console.log('All thresholds met.');
}
