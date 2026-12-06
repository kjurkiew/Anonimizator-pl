import { describe, expect, it } from 'vitest';
import { detectCoordinates } from '../src/detectors/coordinates';
import { normalize } from '../src/normalize';
import { tokenize } from '../src/tokenize';
import { emptyLexicon, engine, texts } from './helpers';

describe('coordinates detector', () => {
  it('finds WGS84 decimal pairs', () => {
    expect(
      texts(detectCoordinates, 'Działka leży w punkcie 52.229676, 21.012229 przy drodze.'),
    ).toEqual(['52.229676, 21.012229']);
    expect(texts(detectCoordinates, 'Lokalizacja: 52.2297, 21.0122.')).toEqual([
      '52.2297, 21.0122',
    ]);
    expect(texts(detectCoordinates, 'GPS: 52.229 21.012')).toEqual(['52.229 21.012']);
    expect(texts(detectCoordinates, 'N 52.229676 E 21.012229')).toEqual([
      'N 52.229676 E 21.012229',
    ]);
  });

  it('finds degrees, minutes and seconds', () => {
    expect(texts(detectCoordinates, `Punkt N 52°13'47" E 21°00'44" na mapie.`)).toEqual([
      `N 52°13'47" E 21°00'44"`,
    ]);
    expect(texts(detectCoordinates, `52°13′47″N, 21°00′44″E`)).toEqual([`52°13′47″N, 21°00′44″E`]);
  });

  it('finds PL-1992 and PL-2000 grid coordinates', () => {
    expect(texts(detectCoordinates, 'X = 512345,12 Y = 7412345,67')).toEqual([
      'X = 512345,12 Y = 7412345,67',
    ]);
    expect(texts(detectCoordinates, 'x: 5789123.4; y: 6543210.2')).toEqual([
      'x: 5789123.4; y: 6543210.2',
    ]);
  });

  it('ignores ordinary numbers with a fraction', () => {
    for (const t of [
      'powierzchnia 12.5, wysokość 21.0',
      'stawki 52.22, 21.01 zł',
      'wartości 52.229676, 121.012229',
      'kurs 4.3125, 4.3301',
      'wersja 52.1234, 13.1234',
      'udział 52,5 21,5',
      'X = 12 Y = 14',
    ]) {
      expect(texts(detectCoordinates, t), t).toEqual([]);
    }
  });

  it('uses the label in the previous table cell', () => {
    const text = normalize('52.229, 21.012').text;
    const lex = emptyLexicon;
    const withLabel = detectCoordinates({
      text,
      tokens: tokenize(text),
      lexicon: lex,
      profile: 'standard',
      lead: 'Współrzędne GPS',
    });
    expect(withLabel).toHaveLength(1);
    expect(
      detectCoordinates({
        text,
        tokens: tokenize(text),
        lexicon: lex,
        profile: 'standard',
        lead: 'Ilość',
      }),
    ).toEqual([]);
  });

  it('replaces coordinates in the standard profile', async () => {
    const e = await engine();
    const r = e.run([
      {
        name: 'a.txt',
        segments: [{ id: '1', text: 'Współrzędne: 52.229676, 21.012229.' }],
        warnings: [],
      },
    ]);
    expect(r.documents[0]!.segments[0]!.output).toBe('Współrzędne: [WSPOLRZEDNE_1].');
  });
});
