import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { guard, SAMPLE, waitReady } from './helpers';

const PAGES = [
  '/',
  '/app/',
  '/przywroc/',
  '/pobierz/',
  '/jak-to-dziala/',
  '/prywatnosc/',
  '/nie-ma-takiej/',
];

for (const scheme of ['light', 'dark'] as const) {
  for (const path of PAGES) {
    test(`axe AA: ${path} (${scheme})`, async ({ page }) => {
      const g = await guard(page);
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await page.goto(path);
      if (path === '/app/') {
        await waitReady(page);
        await page
          .getByTestId('file-input')
          .setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from(SAMPLE) });
        await page.getByRole('button', { name: 'Znajdź dane' }).click();
        await expect(page.getByText(/^Gotowe: /)).toBeVisible();
      }
      const res = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      expect(
        res.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
      ).toEqual([]);
      expect(g.problems).toEqual([]);
    });
  }
}

for (const width of [375, 768, 1280]) {
  for (const path of ['/', '/app/', '/pobierz/']) {
    test(`layout ${width}px: ${path}`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      if (path === '/app/') await waitReady(page);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      await page.screenshot({
        path: info.outputPath(`${path.replace(/\//g, '_') || 'home'}-${width}.png`),
        fullPage: true,
      });
    });
  }
}

test('404 page answers with status 404', async ({ page }) => {
  const r = await page.goto('/nie-ma-takiej/');
  expect(r?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Nie ma takiej strony' })).toBeVisible();
});
