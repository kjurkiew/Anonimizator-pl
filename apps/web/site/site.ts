/**
 * Build-time rendering of the static pages from src/content/pl/*.md.
 * Runs in Node inside the Vite build; no page content is produced at runtime.
 */
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Marked, type Tokens } from 'marked';
import type { Plugin } from 'vite';
import { CSP_META } from './csp.ts';

const here = dirname(fileURLToPath(import.meta.url));
const contentDir = join(here, '..', 'src', 'content', 'pl');
const rootPkg = JSON.parse(readFileSync(join(here, '..', '..', '..', 'package.json'), 'utf8')) as {
  version: string;
};

export const OWNER = 'kjurkiew';
export const REPO = 'Anonimizator-pl';
export const REPO_URL = `https://github.com/${OWNER}/${REPO}`;
export const RELEASES_URL = `${REPO_URL}/releases/latest`;

function commit(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'dev';
  }
}

export interface Md {
  meta: Record<string, string>;
  body: string;
}

export function loadMd(name: string): Md {
  const raw = readFileSync(join(contentDir, `${name}.md`), 'utf8');
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(raw);
  const meta: Record<string, string> = {};
  if (!m) return { meta, body: raw };
  for (const line of m[1]!.split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: m[2]! };
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function tokens(s: string, version: string, sha: string): string {
  return s
    .replace(/\{version\}/g, version)
    .replace(/\{v\}/g, version)
    .replace(/\{commit\}/g, sha)
    .replace(/\{releases\}/g, RELEASES_URL)
    .replace(/\{owner\}/g, OWNER)
    .replace(/\{repo\}/g, REPO);
}

function marked(): Marked {
  const md = new Marked({ gfm: true });
  md.use({
    renderer: {
      link(this: { parser: { parseInline(t: Tokens.Generic[]): string } }, tok: Tokens.Link) {
        const text = this.parser.parseInline(tok.tokens);
        const external = /^https?:/.test(tok.href);
        const cls = tok.title === 'przycisk' ? ' class="button"' : '';
        const rel = external ? ' rel="noopener noreferrer"' : '';
        return `<a href="${escapeHtml(tok.href)}"${cls}${rel}>${text}</a>`;
      },
      table(this: unknown, tok: Tokens.Table) {
        const head = tok.header
          .map((c) => `<th scope="col">${md.parseInline(c.text)}</th>`)
          .join('');
        const rows = tok.rows
          .map((r) => `<tr>${r.map((c) => `<td>${md.parseInline(c.text)}</td>`).join('')}</tr>`)
          .join('');
        return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>\n`;
      },
    },
  });
  return md;
}

const NAV = [
  { href: '/jak-to-dziala/', label: 'Jak to działa' },
  { href: '/pobierz/', label: 'Pobierz' },
  { href: REPO_URL, label: 'Kod na GitHubie' },
];

export function header(current: string): string {
  const links = NAV.map((n) => {
    const aria = n.href === current ? ' aria-current="page"' : '';
    const rel = n.href.startsWith('http') ? ' rel="noopener noreferrer"' : '';
    return `<a href="${n.href}"${aria}${rel}>${n.label}</a>`;
  }).join('');
  return `<a class="skip-link" href="#main">Przejdź do treści</a>
<header class="site-header"><div class="container">
<a class="brand" href="/"><span class="brand-mark" aria-hidden="true"></span>Anonimizator</a>
<nav class="site-nav" aria-label="Główna">${links}</nav>
${current === '/app/' ? '' : '<a class="button small header-cta" href="/app/">Otwórz narzędzie</a>'}
</div></header>`;
}

export function footer(version: string, sha: string): string {
  const commitLink =
    sha === 'dev'
      ? sha
      : `<a href="${REPO_URL}/commit/${sha}" rel="noopener noreferrer">${sha}</a>`;
  return `<footer class="site-footer"><div class="container">
<p class="footer-line"><span>Anonimizator</span><span class="sep" aria-hidden="true">·</span><span>wersja ${escapeHtml(version)} (${commitLink})</span><span class="sep" aria-hidden="true">·</span><span>licencja Apache 2.0</span><span class="sep" aria-hidden="true">·</span><span>bez ciasteczek i analityki</span></p>
<p class="footer-line"><a href="${REPO_URL}" rel="noopener noreferrer">kod na GitHubie</a><span class="sep" aria-hidden="true">·</span><a href="/prywatnosc/">prywatność</a></p>
<span data-theme-switch>motyw: jasny, ciemny, systemowy</span>
</div></footer>`;
}

function headTags(meta: Record<string, string>, production: boolean): string {
  const csp = production
    ? `<meta http-equiv="Content-Security-Policy" content="${CSP_META}" />\n    `
    : '';
  return `${csp}<meta name="referrer" content="no-referrer" />
    <title>${escapeHtml(meta.title ?? 'Anonimizator')}</title>
    <meta name="description" content="${escapeHtml(meta.description ?? '')}" />
    <meta property="og:title" content="${escapeHtml(meta.title ?? 'Anonimizator')}" />
    <meta property="og:description" content="${escapeHtml(meta.description ?? '')}" />
    <meta property="og:image" content="/og.png" />
    <meta property="og:type" content="website" />
    <meta name="theme-color" content="#F3F5F4" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#101514" media="(prefers-color-scheme: dark)" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="manifest" href="/site.webmanifest" />`;
}

export function renderHome(md: Md, html: Marked): string {
  const m = md.meta;
  const swatch = (name: string) => {
    const [a, b, c] = (m[name] ?? '').split('|').map((s) => s.trim());
    return `<figure class="swatch ${name}"><div class="field" aria-hidden="true"></div><figcaption><strong>${escapeHtml(a ?? '')}</strong><span>${escapeHtml(b ?? '')}</span><span>${escapeHtml(c ?? '')}</span></figcaption></figure>`;
  };
  const hero = `<section class="hero">
<div class="hero-text">
<h1>${escapeHtml(m.h1 ?? '')}</h1>
<p class="lead">${escapeHtml(m.lead ?? '')}</p>
<p class="hero-actions"><a class="button" href="/app/">${escapeHtml(m.primary ?? '')}</a> <a class="button secondary" href="/pobierz/">${escapeHtml(m.secondary ?? '')}</a></p>
<p class="small muted">${escapeHtml(m.note ?? '').replace('GitHubie', `<a href="${REPO_URL}" rel="noopener noreferrer">GitHubie</a>`)}</p>
</div>
<div class="swatches">${swatch('seiji')}${swatch('matsuba')}${swatch('sora')}</div>
</section>`;
  const parts = md.body.split(/^## (\d\d) (.+)$/m);
  let sections = '';
  for (let i = 1; i < parts.length; i += 3) {
    const num = parts[i]!;
    const title = parts[i + 1]!;
    let body = parts[i + 2]!;
    let inner: string;
    if (num === '07') {
      // Questions (### …) become <details>.
      const qs = body.split(/^### (.+)$/m);
      inner = '';
      for (let k = 1; k < qs.length; k += 2) {
        inner += `<details><summary>${html.parseInline(qs[k]!.trim())}</summary>${html.parse(qs[k + 1]!.replace(/<!--.*?-->/g, ''))}</details>`;
      }
    } else {
      body = body.replace(/<!--.*?-->/g, '');
      inner = html.parse(body) as string;
    }
    sections += `<section class="topic" id="s${num}"><h2>${escapeHtml(title)}</h2><div class="section-body">${inner}</div></section>\n`;
  }
  return hero + sections;
}

/** Vite plugin: fills <!--HEAD:x-->, <!--HEADER-->, <!--CONTENT:x--> and <!--FOOTER--> in every page. */
export function sitePages(): Plugin {
  let production = false;
  const html = marked();
  const sha = commit();
  const version = rootPkg.version;
  return {
    name: 'anonimizator-site-pages',
    configResolved(c) {
      production = c.command === 'build';
    },
    transformIndexHtml: {
      order: 'pre',
      handler(source, ctx) {
        const path = ctx.path.replace(/index\.html$/, '');
        return source
          .replace(/<!--HEAD:([\w-]+)-->/, (_, name: string) =>
            headTags(loadMd(name).meta, production),
          )
          .replace('<!--HEADER-->', header(path))
          .replace('<!--FOOTER-->', footer(version, sha))
          .replace(/<!--CONTENT:([\w-]+)-->/, (_, name: string) => {
            const md = loadMd(name);
            if (name === 'home') return tokens(renderHome(md, html), version, sha);
            if (name === 'app')
              return '<h1 class="visually-hidden">Anonimizuj dokument</h1><div id="tool"></div>';
            if (name === 'przywroc')
              return (
                tokens(html.parse(md.body) as string, version, sha) + '<div id="restore"></div>'
              );
            return tokens(html.parse(md.body.replace(/<!--.*?-->/g, '')) as string, version, sha);
          });
      },
    },
  };
}
