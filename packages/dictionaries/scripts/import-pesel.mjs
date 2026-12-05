// Imports the full first-name and surname lists published from the PESEL register on dane.gov.pl.
//
// Download the CSV files by hand (or in CI with network access) and pass their paths:
//   node scripts/import-pesel.mjs --first-m imiona_m.csv --first-f imiona_k.csv \
//        --surnames-m nazwiska_m.csv --surnames-f nazwiska_k.csv [--min 20]
//
// Datasets (see DATA_SOURCES.md for dates and licence):
//   https://dane.gov.pl/pl/dataset/1667  (Lista imion występujących w rejestrze PESEL)
//   https://dane.gov.pl/pl/dataset/1681  (Nazwiska występujące w rejestrze PESEL)
// Each CSV has a header row; the first column is the name, the last numeric column is the count.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .reduce((acc, v, i, a) => (v.startsWith('--') ? [...acc, [v.slice(2), a[i + 1]]] : acc), []),
);
const min = Number(args.min ?? 20);

function readCsv(path) {
  const text = readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
  const rows = text.split(/\r?\n/).filter(Boolean);
  const sep = rows[0].includes(';') ? ';' : ',';
  return rows.slice(1).map((r) => r.split(sep).map((c) => c.replace(/^"|"$/g, '').trim()));
}

function titleCase(s) {
  return s
    .toLocaleLowerCase('pl')
    .replace(/(^|[-\s])(\p{L})/gu, (_, p, c) => p + c.toLocaleUpperCase('pl'));
}

function names(path) {
  const out = [];
  for (const row of readCsv(path)) {
    const name = row[0];
    const count = Number(row.filter((c) => /^\d+$/.test(c)).pop() ?? 0);
    if (name && count >= min) out.push(titleCase(name));
  }
  return out;
}

const outDir = join(root, 'data', 'full');
mkdirSync(outDir, { recursive: true });
if (args['first-m'])
  writeFileSync(join(outDir, 'first-names-m.txt'), names(args['first-m']).join('\n'));
if (args['first-f'])
  writeFileSync(join(outDir, 'first-names-f.txt'), names(args['first-f']).join('\n'));
if (args['surnames-m']) {
  // Masculine forms are the lemmas; feminine -ska/-cka/-dzka forms are derived by the engine.
  const masc = names(args['surnames-m']);
  const fem = args['surnames-f'] ? names(args['surnames-f']) : [];
  // Feminine surnames that are not regular derivations (Nowak for a woman is already covered).
  const derived = new Set(masc.map((s) => s.replace(/(sk|ck|dzk)i$/, '$1a').replace(/y$/, 'a')));
  const extra = fem.filter((s) => !derived.has(s) && !masc.includes(s));
  writeFileSync(join(outDir, 'surnames.txt'), [...masc, ...extra].join('\n'));
}
console.log('Written to', outDir, '- now run: pnpm --filter @anonimizator/dictionaries build');
