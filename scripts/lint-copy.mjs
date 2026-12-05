#!/usr/bin/env node
// Checks user-facing copy against docs/STYLE.md.
// Polish: apps/web/src/content/pl/*.md and packages/ui/src/i18n/pl.json. English: README.en.md.
// A line preceded by <!-- lint-copy:ignore reason --> is skipped (the reason is required).
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Stems match all inflected forms (kompleksowy, kompleksowa, kompleksowe…).
export const PL_STEMS = [
  'kompleksow',
  'wszechstronn',
  'innowacyjn',
  'rewolucyjn',
  'przełomow',
  'nowoczesn',
  'intuicyjn',
  'przyjazn',
  'bezproblemow',
  'płynn',
  'solidn',
  'potężn',
  'zaawansowan',
  'kluczow',
  'dedykowan',
];
export const PL_PHRASES = [
  'w dzisiejszych czasach',
  'w erze cyfrowej',
  'warto zauważyć',
  'warto podkreślić',
  'co ciekawe',
  'co więcej',
  'ponadto',
  'nie tylko',
  'odkryj',
  'zanurz się',
  'na wyższy poziom',
  'gwarantujemy',
  'w pełni bezpieczn',
  '100%',
  'podsumowując',
  'reasumując',
  'służy jako',
  'pełna anonimizacja',
  'pełną anonimizację',
  'zgodny z rodo',
  'zgodne z rodo',
  'zgodna z rodo',
];
export const EN_WORDS = [
  'delve',
  'leverage',
  'seamless',
  'robust',
  'comprehensive',
  'cutting-edge',
  'game-changer',
  "it's not just",
  "in today's",
  'moreover',
  'furthermore',
];

const EMOJI = /\p{Extended_Pictographic}/u;

/** Returns a list of problems for one text. `lang` is 'pl' or 'en'. */
export function lintText(text, lang) {
  const problems = [];
  const lines = text.split(/\r?\n/);
  let skipNext = false;
  let inCode = false;
  lines.forEach((line, i) => {
    const ignore = /<!--\s*lint-copy:ignore\s+(\S.*?)\s*-->/.exec(line);
    if (/<!--\s*lint-copy:ignore\s*-->/.test(line)) {
      problems.push({ line: i + 1, message: 'lint-copy:ignore wymaga uzasadnienia' });
    }
    if (ignore) {
      skipNext = true;
      return;
    }
    if (/^\s*```/.test(line)) {
      inCode = !inCode;
      return;
    }
    if (skipNext) {
      skipNext = false;
      return;
    }
    if (inCode) return;
    // Inline code is not copy.
    const plain = line.replace(/`[^`]*`/g, '').replace(/<!--.*?-->/g, '');
    const lower = plain.toLocaleLowerCase(lang === 'pl' ? 'pl' : 'en');
    if (lang === 'pl') {
      for (const s of PL_STEMS) {
        const re = new RegExp(`(^|[^\\p{L}])${s}\\p{L}*`, 'u');
        if (re.test(lower)) problems.push({ line: i + 1, message: `zakazane słowo: ${s}…` });
      }
      for (const p of PL_PHRASES)
        if (lower.includes(p)) problems.push({ line: i + 1, message: `zakazany zwrot: ${p}` });
      if (/!(?!\[)/.test(plain)) problems.push({ line: i + 1, message: 'wykrzyknik' });
    } else {
      for (const w of EN_WORDS) {
        const re = new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
        if (re.test(lower)) problems.push({ line: i + 1, message: `banned word: ${w}` });
      }
    }
    if (EMOJI.test(plain)) problems.push({ line: i + 1, message: 'emoji' });
    if (plain.includes('—')) problems.push({ line: i + 1, message: 'znak „—” w tekście ciągłym' });
  });
  return problems;
}

function collectJsonStrings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectJsonStrings(v, out));
  else if (value && typeof value === 'object')
    Object.values(value).forEach((v) => collectJsonStrings(v, out));
  return out;
}

function main() {
  const targets = [];
  const contentDir = join(root, 'apps/web/src/content/pl');
  if (existsSync(contentDir)) {
    for (const f of readdirSync(contentDir).filter((f) => f.endsWith('.md'))) {
      targets.push({
        path: join(contentDir, f),
        lang: 'pl',
        text: readFileSync(join(contentDir, f), 'utf8'),
      });
    }
  }
  const i18n = join(root, 'packages/ui/src/i18n/pl.json');
  if (existsSync(i18n)) {
    targets.push({
      path: i18n,
      lang: 'pl',
      text: collectJsonStrings(JSON.parse(readFileSync(i18n, 'utf8'))).join('\n'),
    });
  }
  const en = join(root, 'README.en.md');
  if (existsSync(en)) targets.push({ path: en, lang: 'en', text: readFileSync(en, 'utf8') });

  let count = 0;
  for (const t of targets) {
    for (const p of lintText(t.text, t.lang)) {
      count++;
      console.error(`${relative(root, t.path)}:${p.line}: ${p.message}`);
    }
  }
  if (count) {
    console.error(`lint-copy: ${count} problem(s)`);
    process.exit(1);
  }
  console.log(`lint-copy: ${targets.length} file(s) OK`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
