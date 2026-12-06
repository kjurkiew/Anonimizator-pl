import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { emptyList, mergeList, serializeList } from '../../../packages/core/src/custom-list';
import { guard, waitReady } from './helpers';

// Synthetic project document: every name, number and amount is invented.
const LEASE = [
  'UMOWA DZIERŻAWY GRUNTU nr UD/3/2025. Informacje poufne.',
  'Wydzierżawiający: Jan Kowalski, zam. w miejscowości Nowa Wieś, numer identyfikacyjny producenta 061234567.',
  'Przedmiot: dz. nr 123/4, 123/5 i 130, obręb 0012, gmina Nowa Wieś. Projekt Zefir.',
  'Czynsz roczny 12 500,00 zł (słownie: dwanaście tysięcy pięćset złotych 00/100), kara umowna 10%, zgodnie z art. 12/3 regulaminu.',
  'Współrzędne 52.229676, 21.012229. Znak sprawy RI.6733.5.2025. Moc 0,499 MWe.',
  'Treść stanowi tajemnicę przedsiębiorstwa.',
].join('\n\n');
const LEASE_NAME = 'Umowa_dzierzawy_Kowalski_Nowa_Wies.txt';

async function upload(page: Page) {
  await page
    .getByTestId('file-input')
    .setInputFiles({ name: LEASE_NAME, mimeType: 'text/plain', buffer: Buffer.from(LEASE) });
}

test('AI chat preset: tags, banner, file name and fragment copy, offline', async ({
  page,
  context,
}) => {
  const g = await guard(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], {
    origin: 'http://localhost:4173',
  });
  await page.goto('/app/');
  await waitReady(page);
  const after: string[] = [];
  context.on('request', (r) => after.push(r.url()));
  await context.setOffline(true);

  await upload(page);
  await page.getByRole('radio', { name: /Do czatu AI/ }).check();
  await expect(page.getByRole('checkbox', { name: 'Ukrywaj kwoty' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: /Zamieniaj sygnatury/ })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: /parametry instalacji/ })).not.toBeChecked();
  await page.getByRole('button', { name: 'Znajdź dane' }).click();
  await expect(page.getByText(/^Gotowe: \d+ traf/)).toBeVisible();

  // Non-blocking banner with the number and places of the markings.
  const banner = page.getByTestId('confidential');
  await expect(banner).toContainText('Dokument zawiera oznaczenia poufności.');
  await expect(banner).toContainText('Anonimizacja nie zwalnia z umowy o poufności.');
  await expect(banner).toContainText('Znaleźliśmy 2 oznaczenia');
  await expect(banner).toContainText('akapit 1: „Informacje poufne”');
  await expect(banner).toContainText('akapit 6: „tajemnicę przedsiębiorstwa”');
  await expect(page.getByText('Wynik sprawdzony')).toBeVisible();

  const output = page.getByTestId('output');
  await expect(output).toContainText('UMOWA DZIERŻAWY GRUNTU nr [ZNAK_1]');
  await expect(output).toContainText(
    'dz. nr [DZIALKA_1], [DZIALKA_2] i [DZIALKA_3], obręb [OBREB_1]',
  );
  await expect(output).toContainText(
    'Czynsz roczny [KWOTA_1] (słownie: [KWOTA_1]), kara umowna 10%',
  );
  await expect(output).toContainText('art. 12/3');
  await expect(output).toContainText(
    'Współrzędne [WSPOLRZEDNE_1]. Znak sprawy [ZNAK_2]. Moc 0,499 MWe.',
  );
  await expect(output).not.toContainText('Kowalski');
  await expect(page.getByTestId('output-name')).toContainText(
    'Umowa_dzierzawy_OSOBA_1_MIEJSCOWOSC_1',
  );

  // Select the second paragraph of the result and copy only it.
  await page.evaluate(() => {
    const p = document.querySelectorAll('[data-testid=output] p')[1]!;
    const range = document.createRange();
    range.selectNodeContents(p);
    const sel = document.getSelection()!;
    sel.removeAllRanges();
    sel.addRange(range);
  });
  await page.getByRole('button', { name: 'Kopiuj zaznaczony fragment' }).click();
  await expect(page.getByText(/^Skopiowano \d+ znak/)).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe(
    'Wydzierżawiający: [OSOBA_1], zam. w miejscowości [MIEJSCOWOSC_1], numer identyfikacyjny producenta [PRODUCENT_1].',
  );

  const [dl] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Pobierz wynik' }).click(),
  ]);
  expect(dl.suggestedFilename()).toBe('Umowa_dzierzawy_OSOBA_1_MIEJSCOWOSC_1.anon.txt');
  const text = readFileSync((await dl.path())!, 'utf8');
  expect(text).not.toContain('Kowalski');
  expect(text).not.toContain('123/4');
  expect(text).toContain('[KWOTA_1]');

  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  expect(after.filter((u) => !u.startsWith('blob:'))).toEqual([]);
  expect(g.problems).toEqual([]);
});

test('copying a fragment needs a selection', async ({ page }) => {
  await page.goto('/app/');
  await waitReady(page);
  await upload(page);
  await page.getByRole('button', { name: 'Znajdź dane' }).click();
  await page.getByRole('button', { name: 'Kopiuj zaznaczony fragment' }).click();
  await expect(page.getByText('Najpierw zaznacz fragment w podglądzie wyniku.')).toBeVisible();
});

test('neutral file name', async ({ page }) => {
  await page.goto('/app/');
  await waitReady(page);
  await upload(page);
  await page.getByRole('radio', { name: /Nazwa neutralna/ }).check();
  await page.getByRole('button', { name: 'Znajdź dane' }).click();
  const [dl] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Pobierz wynik' }).click(),
  ]);
  expect(dl.suggestedFilename()).toBe('dokument-1.anon.txt');
});

test('custom list: encrypted import, use and export', async ({ page }) => {
  const g = await guard(page);
  const list = mergeList(emptyList(), [
    { kind: 'hide', text: 'Projekt Zefir', type: 'TERM' },
    { kind: 'ignore', text: 'Wydzierżawiający' },
  ]);
  const json = await serializeList(list, 'hasło listy', 1000);
  await page.goto('/app/');
  await waitReady(page);
  await upload(page);

  await page.getByTestId('list-input').setInputFiles({
    name: 'firma.lista.json',
    mimeType: 'application/json',
    buffer: Buffer.from(json),
  });
  await expect(page.getByText('Lista jest zaszyfrowana.')).toBeVisible();
  await page.getByLabel('Hasło do listy (opcjonalnie)').fill('złe hasło');
  await page.getByRole('button', { name: 'Otwórz listę' }).click();
  await expect(page.getByText('Hasło nie pasuje do tej listy.')).toBeVisible();
  await page.getByLabel('Hasło do listy (opcjonalnie)').fill('hasło listy');
  await page.getByRole('button', { name: 'Otwórz listę' }).click();
  await expect(page.getByTestId('list-count')).toHaveText(
    'Na liście: 1 do ukrycia, 1 do pominięcia.',
  );

  await page.getByRole('button', { name: 'Znajdź dane' }).click();
  await expect(page.getByTestId('output')).toContainText('[NAZWA_1].');

  await page.getByLabel('Hasło do listy (opcjonalnie)').fill('');
  const [dl] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Zapisz listę' }).click(),
  ]);
  expect(dl.suggestedFilename()).toBe('anonimizator.lista.json');
  const saved = JSON.parse(readFileSync((await dl.path())!, 'utf8'));
  expect(saved.hide).toEqual([{ text: 'Projekt Zefir', type: 'TERM' }]);
  expect(saved.ignore).toEqual(['Wydzierżawiający']);
  expect(g.problems).toEqual([]);
});
