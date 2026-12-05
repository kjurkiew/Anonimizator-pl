import { expect, type Page } from '@playwright/test';

/** Fails the test on any CSP violation or uncaught error on the page. */
export async function guard(page: Page): Promise<{ problems: string[] }> {
  const problems: string[] = [];
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      console.error(`CSP-VIOLATION ${e.violatedDirective} ${e.blockedURI}`);
    });
  });
  page.on('console', (m) => {
    if (m.text().startsWith('CSP-VIOLATION')) problems.push(m.text());
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  return { problems };
}

export async function waitReady(page: Page): Promise<void> {
  await expect(page.getByText('Gotowe. Wszystko działa na tym urządzeniu')).toBeVisible({
    timeout: 30_000,
  });
}

export const SAMPLE =
  'Powód Jan Kowalski, PESEL 44051401359, zam. ul. Długa 5, 00-950 Warszawa, tel. 501 234 567.\n\nKowalskiego reprezentuje adw. Anna Nowak.';
