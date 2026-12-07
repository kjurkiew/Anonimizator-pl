import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { goldenDocx } from '../../../packages/formats/test/fixtures';
import { guard, SAMPLE, waitReady } from './helpers';

test('full flow without any network request after "Gotowe"', async ({ page, context }) => {
  const g = await guard(page);
  await page.goto('/app/');
  await waitReady(page);
  const after: string[] = [];
  context.on('request', (r) => after.push(r.url()));
  page.on('request', (r) => after.push(r.url()));
  await context.setOffline(true);

  await page
    .getByTestId('file-input')
    .setInputFiles({ name: 'pozew.txt', mimeType: 'text/plain', buffer: Buffer.from(SAMPLE) });
  await page.getByRole('button', { name: 'Znajdź dane' }).click();
  await expect(page.getByText(/^Gotowe: \d+ traf/)).toBeVisible();
  await expect(page.getByText('Wynik sprawdzony')).toBeVisible();

  const [dl] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Pobierz wynik' }).click(),
  ]);
  expect(dl.suggestedFilename()).toBe('pozew.anon.txt');
  const text = readFileSync((await dl.path())!, 'utf8');
  expect(text).toContain('[OSOBA_1]');
  expect(text).not.toContain('Kowalski');
  expect(text).not.toContain('44051401359');

  expect(after.filter((u) => !u.startsWith('blob:'))).toEqual([]);
  expect(g.problems).toEqual([]);
});

test('DOCX keeps no original anywhere and toggling an entity works', async ({ page }) => {
  const g = await guard(page);
  await page.goto('/app/');
  await waitReady(page);
  await page.getByTestId('file-input').setInputFiles({
    name: 'akta.docx',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(goldenDocx()),
  });
  await page.getByRole('button', { name: 'Znajdź dane' }).click();
  await expect(page.getByText('Dokument zawiera 1 obraz')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sprawdź, co znaleźliśmy' })).toBeVisible();

  // Turn one person off from the entity panel and back on.
  const box = page.getByRole('checkbox', { name: /Anna Nowak/ }).first();
  await box.uncheck();
  await expect(box).not.toBeChecked();
  await box.check();

  const [dl] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Pobierz wynik' }).click(),
  ]);
  expect(dl.suggestedFilename()).toBe('akta.anon.docx');
  expect(g.problems).toEqual([]);
});

test('hide everywhere from a text selection', async ({ page }) => {
  await guard(page);
  await page.goto('/app/');
  await waitReady(page);
  await page.getByTestId('file-input').setInputFiles({
    name: 'n.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Ziutek przyszedł. Potem Ziutek wyszedł.'),
  });
  await page.getByRole('button', { name: 'Znajdź dane' }).click();
  await expect(page.getByText('Nie znaleźliśmy danych osobowych')).toBeVisible();
  const para = page.locator('.seg').first();
  await para.evaluate((el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.textContent?.includes('Ziutek') ? 1 : 3),
    });
    const node = walker.nextNode()!;
    const r = document.createRange();
    r.setStart(node, 0);
    r.setEnd(node, 6);
    const s = window.getSelection()!;
    s.removeAllRanges();
    s.addRange(r);
  });
  await para.dispatchEvent('mouseup');
  await page.getByRole('button', { name: 'Ukryj wszędzie „Ziutek”' }).click();
  await expect(page.getByRole('checkbox', { name: /Ziutek · 2 wystąpienia/ })).toBeChecked();
});

test('pseudonymisation map restores markers on /przywroc', async ({ page }) => {
  const g = await guard(page);
  await page.goto('/app/');
  await waitReady(page);
  await page
    .getByTestId('file-input')
    .setInputFiles({ name: 'p.txt', mimeType: 'text/plain', buffer: Buffer.from(SAMPLE) });
  await page.getByLabel(/Pseudonimizacja/).check();
  await page.getByRole('button', { name: 'Znajdź dane' }).click();
  await page.getByLabel('Hasło do mapy (opcjonalnie)').fill('sekret');
  const [dl] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Pobierz mapę' }).click(),
  ]);
  expect(dl.suggestedFilename()).toBe('p.mapa-pii.json');
  const mapPath = (await dl.path())!;
  expect(readFileSync(mapPath, 'utf8')).not.toContain('Kowalski');

  await page.goto('/przywroc/');
  await page.getByTestId('restore-answer').fill('Pan [OSOBA_1] i [OSOBA_9].');
  await page.getByTestId('restore-map').setInputFiles(mapPath);
  await page.getByLabel('Hasło do mapy', { exact: true }).fill('sekret');
  await page.getByRole('button', { name: 'Przywróć' }).click();
  await expect(page.getByTestId('restore-output')).toHaveValue('Pan Jan Kowalski i [OSOBA_9].');
  await expect(page.getByText('[OSOBA_9]', { exact: false }).first()).toBeVisible();

  await page.getByLabel('Hasło do mapy', { exact: true }).fill('złe');
  await page.getByRole('button', { name: 'Przywróć' }).click();
  await expect(page.getByText('Hasło nie pasuje do tej mapy.')).toBeVisible();
  expect(g.problems).toEqual([]);
});

test('unsupported .doc shows the message from the content', async ({ page }) => {
  await page.goto('/app/');
  await waitReady(page);
  await page.getByTestId('file-input').setInputFiles({
    name: 'stary.doc',
    mimeType: 'application/msword',
    buffer: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
  });
  await page.getByRole('button', { name: 'Znajdź dane' }).click();
  await expect(page.getByText('Nie obsługujemy formatu .doc.')).toBeVisible();
});

test('/app works with the keyboard alone', async ({ page }) => {
  await page.goto('/app/');
  await waitReady(page);
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'albo wybierz je z dysku' }).focus();
  await page.keyboard.press('Enter');
  await (
    await chooser
  ).setFiles({ name: 'k.txt', mimeType: 'text/plain', buffer: Buffer.from(SAMPLE) });
  const find = page.getByRole('button', { name: 'Znajdź dane' });
  await find.focus();
  await page.keyboard.press('Enter');
  const hit = page.locator('.hit[role=button]').first();
  await expect(hit).toBeVisible();
  await hit.focus();
  await page.keyboard.press('Enter');
  const off = page.getByRole('button', { name: 'Odznacz wszystkie wystąpienia' });
  await off.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.hit.off').first()).toBeVisible();
});

test('PDF can be downloaded as an image-only PDF with black boxes', async ({ page }) => {
  const { PDFDocument, StandardFonts } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc
    .addPage([595, 842])
    .drawText('Powod Jan Kowalski, PESEL 44051401359.', { x: 50, y: 780, size: 12, font });
  const bytes = await doc.save();
  const g = await guard(page);
  await page.goto('/app/');
  await waitReady(page);
  await page
    .getByTestId('file-input')
    .setInputFiles({ name: 'skan.pdf', mimeType: 'application/pdf', buffer: Buffer.from(bytes) });
  await page.getByRole('button', { name: 'Znajdź dane' }).click();
  await page.getByLabel('PDF z czarnymi paskami').check();
  const [dl] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Pobierz wynik' }).click(),
  ]);
  expect(dl.suggestedFilename()).toBe('skan.anon.pdf');
  const out = readFileSync((await dl.path())!);
  expect(out.subarray(0, 4).toString()).toBe('%PDF');
  const parsed = await PDFDocument.load(out);
  expect(parsed.getPageCount()).toBe(1);
  expect(out.toString('latin1')).not.toContain('Kowalski');
  expect(out.toString('latin1')).toContain('/DCTDecode');
  expect(g.problems).toEqual([]);
});

test('download button is on screen right after upload, without "Znajdź dane"', async ({ page }) => {
  for (const size of [
    { width: 1280, height: 800 },
    { width: 375, height: 700 },
  ]) {
    await page.setViewportSize(size);
    await page.goto('/app/');
    await waitReady(page);
    await page
      .getByTestId('file-input')
      .setInputFiles({ name: 'szybki.txt', mimeType: 'text/plain', buffer: Buffer.from(SAMPLE) });
    const download = page.getByRole('button', { name: 'Pobierz wynik' });
    await expect(download).toBeEnabled();
    await expect(download).toBeInViewport();

    // It stays in view while the reader scrolls down through the review.
    await page.getByRole('heading', { name: 'Podgląd wyniku' }).scrollIntoViewIfNeeded();
    await expect(download).toBeInViewport();
    const [dl] = await Promise.all([page.waitForEvent('download'), download.click()]);
    expect(dl.suggestedFilename()).toBe('szybki.anon.txt');
  }
});

test('changing a setting updates the result on its own', async ({ page }) => {
  await page.goto('/app/');
  await waitReady(page);
  await page
    .getByTestId('file-input')
    .setInputFiles({ name: 'u.txt', mimeType: 'text/plain', buffer: Buffer.from(SAMPLE) });
  const output = page.getByTestId('output');
  await expect(output).toContainText('[OSOBA_1]');
  await page.getByRole('radio', { name: 'Czarny pasek' }).check();
  await expect(output).not.toContainText('[OSOBA_1]');
  await expect(output).toContainText('█');
});
