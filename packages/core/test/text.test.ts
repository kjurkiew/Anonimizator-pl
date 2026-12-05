import { describe, expect, it } from 'vitest';
import { normalize, toOriginal } from '../src/normalize';
import { tokenize } from '../src/tokenize';

describe('normalize', () => {
  it('replaces special spaces and dashes without changing length', () => {
    const n = normalize('Jan Kowalski–Nowak');
    expect(n.text).toBe('Jan Kowalski-Nowak');
    expect(toOriginal(n, 4, 12)).toEqual([4, 12]);
  });

  it('drops soft hyphens and maps offsets back', () => {
    const src = 'Kowal­skiego';
    const n = normalize(src);
    expect(n.text).toBe('Kowalskiego');
    expect(toOriginal(n, 0, n.text.length)).toEqual([0, src.length]);
  });

  it('expands ligatures', () => {
    const n = normalize('ﬁrma');
    expect(n.text).toBe('firma');
    expect(toOriginal(n, 0, 2)).toEqual([0, 1]);
  });

  it('composes decomposed Polish letters (NFC)', () => {
    const src = 'Źródło';
    const n = normalize(src);
    expect(n.text).toBe('Źródło');
    expect(toOriginal(n, 0, 1)).toEqual([0, 2]);
  });
});

describe('tokenize', () => {
  it('keeps hyphenated names together', () => {
    expect(tokenize('Anna Nowak-Wiśniewska').map((t) => t.text)).toEqual([
      'Anna',
      'Nowak-Wiśniewska',
    ]);
  });

  it('does not end sentences after legal abbreviations and initials', () => {
    const toks = tokenize('Zob. art. 5 ust. 2. Pismo podpisał J. Kowalski. Nowak odmówił.');
    const starts = toks.filter((t) => t.sentenceStart).map((t) => t.text);
    expect(starts).toEqual(['Zob', 'Pismo', 'Nowak']);
  });

  it('starts a sentence after a newline', () => {
    const toks = tokenize('Strona 1\nKowalski');
    expect(toks.find((t) => t.text === 'Kowalski')?.sentenceStart).toBe(true);
  });
});
