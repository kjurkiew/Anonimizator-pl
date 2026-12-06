// Records the README demo: drives /app in Chromium, saves frames, then builds docs/assets/demo.gif.
// Usage: pnpm build && pnpm --filter @anonimizator/e2e run demo
// All data in the sample is made up; the identifiers come from the test generators.
import { chromium } from '@playwright/test';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, '../../..');
const PORT = process.env.PORT ?? '4180';
const FPS = 12;
const W = 1280;
const H = 720;

const SAMPLE = [
  'Powód Jan Kowalski, PESEL 69041961279, zam. ul. Długa 5, 00-950 Warszawa, tel. 598 970 994, e-mail jan.kowalski@example.com.',
  'Pozwana: Budmax sp. z o.o. z siedzibą we Wrocławiu, NIP 495-022-79-96, rachunek PL69 1722 4268 3900 3773 9663 0919.',
  'Kowalskiego reprezentuje adw. Anna Nowak. Dowód osobisty powoda: UGL619687.',
].join('\n\n');

const frames = mkdtempSync(join(tmpdir(), 'anon-demo-'));
let n = 0;

const server = spawn(process.execPath, [join(here, '../serve.mjs')], {
  env: { ...process.env, PORT },
  stdio: 'ignore',
});

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
try {
  const context = await browser.newContext({
    viewport: { width: W, height: H },
    colorScheme: 'light',
    acceptDownloads: true,
  });
  const page = await context.newPage();

  /** Captures frames for the given time at FPS, so the GIF plays at real speed. */
  const hold = async (ms) => {
    for (let i = 0; i < Math.round((ms / 1000) * FPS); i++) {
      await page.screenshot({ path: join(frames, `${String(n++).padStart(4, '0')}.png`) });
    }
  };
  /** Smooth scroll to y over the given time, one step per frame. */
  const scrollTo = async (y, ms) => {
    const from = await page.evaluate(() => window.scrollY);
    const steps = Math.max(1, Math.round((ms / 1000) * FPS));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      await page.evaluate((v) => window.scrollTo(0, v), from + (y - from) * e);
      await hold(1000 / FPS);
    }
  };
  /** Moves a drawn pointer to the element, so viewers see what gets clicked. */
  const pointTo = async (locator, ms = 600) => {
    const box = await locator.boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const steps = Math.round((ms / 1000) * FPS);
    const start = await page.evaluate(() => {
      const p = document.getElementById('demo-pointer');
      return { x: parseFloat(p.style.left), y: parseFloat(p.style.top) };
    });
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const e = 1 - (1 - t) ** 3;
      await page.evaluate(
        ([px, py]) => {
          const p = document.getElementById('demo-pointer');
          p.style.left = `${px}px`;
          p.style.top = `${py}px`;
        },
        [start.x + (x - start.x) * e, start.y + (y - start.y) * e],
      );
      await hold(1000 / FPS);
    }
  };
  const addPointer = () =>
    page.evaluate(() => {
      const p = document.createElement('div');
      p.id = 'demo-pointer';
      p.style.cssText =
        'position:fixed;left:640px;top:600px;width:22px;height:22px;margin:-11px 0 0 -11px;' +
        'border-radius:50%;background:rgb(17 106 91 / 0.35);border:2px solid #116a5b;' +
        'pointer-events:none;z-index:9999';
      document.body.append(p);
    });

  for (let i = 0; i < 50; i++) {
    try {
      await page.goto(`http://localhost:${PORT}/app/`);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  await page.getByText('Gotowe. Wszystko działa').waitFor({ timeout: 30_000 });
  await addPointer();
  await hold(900);

  await pointTo(page.getByRole('button', { name: 'albo wybierz je z dysku' }));
  await page
    .getByTestId('file-input')
    .setInputFiles({ name: 'pozew.txt', mimeType: 'text/plain', buffer: Buffer.from(SAMPLE) });
  await hold(700);

  const find = page.getByRole('button', { name: 'Znajdź dane' });
  const findY = await find.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  await scrollTo(findY - 420, 900);
  await hold(500);
  await pointTo(find);
  await find.click();
  await page.getByText('Wynik sprawdzony').waitFor();
  await hold(600);

  const review = page.getByRole('heading', { name: 'Sprawdź, co znaleźliśmy' });
  const reviewY = await review.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  await scrollTo(reviewY - 24, 1100);
  await hold(1500);

  const hit = page.locator('.hit', { hasText: 'Kowalskiego' }).first();
  await pointTo(hit);
  await hit.click();
  await hold(1300);
  await page.keyboard.press('Escape');
  await page.mouse.click(5, 5);
  await hold(300);

  const exportY = await page
    .getByRole('heading', { name: 'Pobierz wynik' })
    .evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  await scrollTo(exportY - 300, 900);
  const dlButton = page.getByRole('button', { name: 'Pobierz wynik' });
  await pointTo(dlButton);
  const [dl] = await Promise.all([page.waitForEvent('download'), dlButton.click()]);
  await hold(500);
  const output = readFileSync(await dl.path(), 'utf8');

  // Show the downloaded file as it is. The page is served by a route without the site's CSP,
  // so inline styles work; fonts come from packages/ui as data URLs.
  const font = (f) =>
    `url(data:font/woff2;base64,${readFileSync(join(root, 'packages/ui/src/fonts', f)).toString('base64')})`;
  const EXT = 'U+0100-02BA, U+02BD-02FF, U+1E00-1EFF';
  const face = (family, weight, file) =>
    ['latin', 'latin-ext']
      .map(
        (sub) =>
          `@font-face{font-family:${family};font-weight:${weight};src:${font(`${file}-${sub}-${weight}-normal.woff2`)}` +
          (sub === 'latin-ext' ? `;unicode-range:${EXT}}` : `;unicode-range:U+0000-00FF}`),
      )
      .join('');
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const html = `<!doctype html><meta charset="utf-8"><style>
    ${face('Sans', 400, 'source-sans-3')}
    ${face('Serif', 600, 'source-serif-4')}
    ${face('Mono', 400, 'source-code-pro')}
    body{margin:0;background:#f3f5f4;color:#131817;font:17px/28px Sans,sans-serif}
    main{max-width:1120px;margin:96px auto;padding:0 80px}
    h1{font:600 28px/36px Serif,serif;margin:0 0 8px}
    p{margin:0 0 24px;color:#56625e}
    pre{margin:0;padding:28px 32px;background:#fff;border:1px solid #d3dbd8;white-space:pre-wrap;
      font:18px/32px Mono,monospace}
    </style><main><h1>Wynik</h1><p>${esc(dl.suggestedFilename())}</p><pre>${esc(output)}</pre></main>`;
  await page.route('**/__demo-output', (r) =>
    r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }),
  );
  await page.goto(`http://localhost:${PORT}/__demo-output`);
  await hold(2600);
} finally {
  await browser.close();
  server.kill();
}

const gif = join(root, 'docs/assets/demo.gif');
const py = spawnSync('python3', [join(here, 'make_gif.py'), frames, gif, String(FPS)], {
  stdio: 'inherit',
});
rmSync(frames, { recursive: true, force: true });
process.exit(py.status ?? 1);
