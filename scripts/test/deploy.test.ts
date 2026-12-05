import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CSP } from '../../apps/web/site/csp';

const headers = readFileSync('deploy/_headers', 'utf8');
const caddy = readFileSync('deploy/Caddyfile', 'utf8');

describe('deploy configuration', () => {
  it('uses the exact CSP of the site', () => {
    expect(CSP).toBe(
      "default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' blob: data:; font-src 'self'; manifest-src 'self'; connect-src 'none'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; upgrade-insecure-requests",
    );
    expect(CSP).not.toMatch(/unsafe-(inline|eval)|wasm-unsafe-eval/);
  });

  it('has the same CSP in _headers and Caddyfile', () => {
    expect(headers).toContain(`Content-Security-Policy: ${CSP}`);
    expect(caddy).toContain(`Content-Security-Policy "${CSP}"`);
  });

  it('sends the other security headers', () => {
    for (const h of [
      'Referrer-Policy',
      'X-Content-Type-Options',
      'Permissions-Policy',
      'Cross-Origin-Opener-Policy',
      'Strict-Transport-Security',
    ]) {
      expect(headers).toContain(h);
      expect(caddy).toContain(h);
    }
    expect(headers).toMatch(/\/assets\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/);
  });

  it('does not log visits in Caddy', () => {
    expect(caddy).not.toMatch(/^\s*log\b/m);
  });
});
