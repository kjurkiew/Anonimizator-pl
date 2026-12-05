// Imports place and street names from the TERYT register (GUS).
//   node scripts/import-teryt.mjs --simc SIMC_Urzedowy.csv --ulic ULIC_Urzedowy.csv
// Files: https://eteryt.stat.gov.pl/eTeryt/rejestr_teryt/udostepnianie_danych/baza_teryt/uzytkownicy_indywidualni/pobieranie/pliki_pelne.aspx
// SIMC: column NAZWA holds the place name. ULIC: columns NAZWA_1 (main part) and NAZWA_2 (first part, e.g. a first name).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .reduce((acc, v, i, a) => (v.startsWith('--') ? [...acc, [v.slice(2), a[i + 1]]] : acc), []),
);

function readCsv(path) {
  const text = readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
  const rows = text.split(/\r?\n/).filter(Boolean);
  const header = rows[0].split(';').map((h) => h.trim());
  return rows
    .slice(1)
    .map((r) => Object.fromEntries(r.split(';').map((c, i) => [header[i], c.trim()])));
}

const outDir = join(root, 'data', 'full');
mkdirSync(outDir, { recursive: true });
if (args.simc) {
  const sample = readFileSync(join(root, 'data', 'sample', 'cities.txt'), 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('#'));
  const withForms = new Map(sample.map((l) => [l.split('|')[0], l]));
  const names = new Set(
    readCsv(args.simc)
      .map((r) => r.NAZWA)
      .filter(Boolean),
  );
  const lines = [...names].map((n) => withForms.get(n) ?? n);
  writeFileSync(join(outDir, 'cities.txt'), lines.join('\n'));
}
if (args.ulic) {
  const names = new Set(
    readCsv(args.ulic)
      .map((r) => [r.NAZWA_2, r.NAZWA_1].filter(Boolean).join(' '))
      .filter(Boolean),
  );
  writeFileSync(join(outDir, 'streets.txt'), [...names].join('\n'));
}
console.log('Written to', outDir, '- now run: pnpm --filter @anonimizator/dictionaries build');
