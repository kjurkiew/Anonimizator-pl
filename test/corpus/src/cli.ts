import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEngine } from '@anonimizator/core';
import { checkThresholds, evaluate, THRESHOLDS } from './evaluate';
import { generateCorpus } from './generate';

const here = dirname(fileURLToPath(import.meta.url));
const cmd = process.argv[2] ?? 'evaluate';
const docs = generateCorpus();

if (cmd === 'generate') {
  const out = join(here, '..', 'out');
  mkdirSync(out, { recursive: true });
  for (const d of docs) {
    writeFileSync(join(out, `${d.id}.txt`), d.paragraphs.join('\n'));
    writeFileSync(join(out, `${d.id}.gold.json`), JSON.stringify(d.gold, null, 2));
  }
  console.log(`Written ${docs.length} documents to ${out}`);
} else {
  const engine = await createEngine();
  const ev = evaluate(engine, docs);
  const rows = Object.entries(ev.byCategory)
    .sort()
    .map(([c, m]) => {
      const t = THRESHOLDS[c];
      return `| ${c} | ${m.tp} | ${m.fn} | ${m.fp} | ${m.recall.toFixed(3)} | ${m.precision.toFixed(3)} | ${t ? `${t.recall} / ${t.precision}` : '-'} |`;
    });
  const table = [
    '| Kategoria | TP | FN | FP | Recall | Precision | Próg R / P |',
    '|---|---|---|---|---|---|---|',
    ...rows,
  ].join('\n');
  console.log(table);
  for (const m of ev.misses.slice(0, 15))
    console.log(`MISS ${m.category}: "${m.text}" in: ${m.context}`);
  for (const m of ev.falsePositives.slice(0, 15))
    console.log(`FP   ${m.category}: "${m.text}" in: ${m.context}`);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `## Korpus syntetyczny (${docs.length} dokumentów)\n\n${table}\n`,
    );
  const failed = checkThresholds(ev);
  if (failed.length) {
    console.error('Thresholds not met:\n' + failed.join('\n'));
    process.exit(1);
  }
  console.log('All thresholds met.');
}
