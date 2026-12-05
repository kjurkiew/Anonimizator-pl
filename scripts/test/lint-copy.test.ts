import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ESM script without types
import { lintText } from '../lint-copy.mjs';

describe('lint-copy', () => {
  it('accepts plain Polish copy', () => {
    expect(lintText('Wgraj plik DOCX. Narzędzie znajdzie numery PESEL.', 'pl')).toEqual([]);
  });

  it('rejects banned stems in any inflection', () => {
    const p = lintText('To kompleksowe i intuicyjne narzędzie.', 'pl');
    expect(p.map((x: { message: string }) => x.message)).toEqual(
      expect.arrayContaining([
        expect.stringContaining('kompleksow'),
        expect.stringContaining('intuicyjn'),
      ]),
    );
  });

  it('rejects exclamation marks, emoji and em dashes', () => {
    expect(lintText('Gotowe!', 'pl')).toHaveLength(1);
    expect(lintText('Gotowe 🎉', 'pl')).toHaveLength(1);
    expect(lintText('Plik — zostaje u ciebie', 'pl')).toHaveLength(1);
  });

  it('skips a line after an ignore comment with a reason', () => {
    expect(
      lintText(
        '<!-- lint-copy:ignore pytanie cytuje użytkownika -->\nCzy wynik jest zgodny z RODO?',
        'pl',
      ),
    ).toEqual([]);
  });

  it('requires a reason in the ignore comment', () => {
    expect(lintText('<!-- lint-copy:ignore -->\nok', 'pl')).toHaveLength(1);
  });

  it('checks English README words', () => {
    expect(lintText('A robust and seamless tool.', 'en')).toHaveLength(2);
    expect(lintText('It runs in the browser.', 'en')).toEqual([]);
  });

  it('ignores inline code and code blocks', () => {
    expect(lintText('Uruchom `100%`\n```\nponadto\n```', 'pl')).toEqual([]);
  });
});
