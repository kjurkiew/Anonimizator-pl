// Renders public/og.png (1200×630): the slogan and one line before and after anonymisation.
// Run: node scripts/og.cjs
const { chromium } = require('playwright');
const { join } = require('node:path');
const { readFileSync } = require('node:fs');
const dir = join(__dirname, '../../../packages/ui/src/fonts');
const f = (n) => `data:font/woff2;base64,${readFileSync(join(dir, n)).toString('base64')}`;
const html = `<!doctype html><html><head><style>
@font-face{font-family:S;src:url(${f('source-serif-4-latin-ext-600-normal.woff2')})}
@font-face{font-family:S;src:url(${f('source-serif-4-latin-600-normal.woff2')});unicode-range:U+0000-00FF}
@font-face{font-family:T;src:url(${f('source-sans-3-latin-ext-400-normal.woff2')});unicode-range:U+0100-02FF}
@font-face{font-family:T;src:url(${f('source-sans-3-latin-400-normal.woff2')})}
@font-face{font-family:M;src:url(${f('source-code-pro-latin-400-normal.woff2')})}
body{margin:0;width:1200px;height:630px;background:#F3F5F4;color:#131817;font-family:T;
display:flex;flex-direction:column;justify-content:space-between;padding:72px;box-sizing:border-box}
.brand{display:flex;align-items:center;gap:14px;font-size:26px}
.bar{width:27px;height:15px;background:#116A5B}
h1{font-family:S;font-weight:600;font-size:60px;line-height:70px;margin:0;max-width:900px}
.doc{font-family:M;font-size:26px;line-height:44px;border-top:1px solid #D3DBD8;padding-top:28px}
.old{color:#56625E;text-decoration:line-through;text-decoration-color:#7A8783}
.tag{background:#DBEBE6;color:#131817;outline:2px solid #116A5B;padding:0 6px}
</style></head><body>
<div class="brand"><span class="bar"></span>Anonimizator</div>
<h1>Usuń dane osobowe z dokumentu, zanim wyślesz go do AI</h1>
<div class="doc">Powód <span class="old">Jan Kowalski</span> <span class="tag">[OSOBA_1]</span>, PESEL <span class="tag">[PESEL_1]</span></div>
</body></html>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.setContent(html);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: join(__dirname, '../public/og.png') });
  await b.close();
})();
