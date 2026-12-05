// Static server for tests: serves apps/web/dist with the headers from deploy/_headers.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const dist = join(root, 'apps/web/dist');
const port = Number(process.env.PORT ?? 4173);

/** Parses the Netlify/Cloudflare _headers format. */
export function parseHeaders(text) {
  const rules = [];
  let cur;
  for (const line of text.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      cur = { pattern: line.trim(), headers: {} };
      rules.push(cur);
    } else if (cur) {
      const i = line.indexOf(':');
      cur.headers[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  return rules;
}

const rules = parseHeaders(readFileSync(join(root, 'deploy/_headers'), 'utf8'));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.mjs': 'text/javascript',
};

function match(pattern, path) {
  const re = new RegExp(
    '^' + pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$',
  );
  return re.test(path);
}

createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  let file = join(dist, path);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  let status = 200;
  if (!existsSync(file)) {
    status = 404;
    file = join(dist, '404.html');
  }
  const headers = {};
  for (const r of rules) if (match(r.pattern, path)) Object.assign(headers, r.headers);
  // HSTS and upgrade-insecure-requests make no sense on http://localhost in tests.
  delete headers['Strict-Transport-Security'];
  if (headers['Content-Security-Policy'])
    headers['Content-Security-Policy'] = headers['Content-Security-Policy'].replace(
      '; upgrade-insecure-requests',
      '',
    );
  headers['Content-Type'] = TYPES[extname(file)] ?? 'application/octet-stream';
  res.writeHead(status, headers);
  res.end(readFileSync(file));
}).listen(port, () => console.log(`serving ${dist} on http://localhost:${port}`));
