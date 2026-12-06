import { describe, expect, it } from 'vitest';
import { detectParcels, detectPrecincts } from '../src/detectors/land';
import { normalize } from '../src/normalize';
import { tokenize } from '../src/tokenize';
import { emptyLexicon, realLexicon, texts } from './helpers';

describe('land parcels', () => {
  it('finds a number after each trigger', () => {
    for (const t of [
      'dz. 123/4',
      'dz. nr 123/4',
      'dz. ewid. 123/4',
      'działka nr 123/4',
      'działki nr 123/4',
      'działkę nr 123/4',
      'działce ewidencyjnej nr 123/4',
      'działkami nr 123/4',
      'z działek nr 123/4',
      'nr ewid. 123/4',
      'nr ewidencyjny 123/4',
      'numer działki 123/4',
      'działka ewidencyjna o numerze 123/4',
    ]) {
      expect(texts(detectParcels, `Grunt: ${t}, pow. 1,2 ha.`), t).toEqual(['123/4']);
    }
  });

  it('splits lists and ranges into separate parcels', () => {
    expect(texts(detectParcels, 'dz. nr 12/3, 12/4 i 15 w obrębie')).toEqual([
      '12/3',
      '12/4',
      '15',
    ]);
    expect(texts(detectParcels, 'działki nr 123/1–123/5 oraz 130')).toEqual([
      '123/1',
      '123/5',
      '130',
    ]);
  });

  it('finds a TERYT parcel identifier without a trigger', () => {
    expect(
      texts(detectParcels, 'Identyfikator 141201_1.0001.123/4 oraz 141201_1.0001.AR_3.123/4.'),
    ).toEqual(['141201_1.0001.123/4', '141201_1.0001.AR_3.123/4']);
  });

  it('ignores fractions, articles, contract numbers and dates', () => {
    for (const t of [
      'zgodnie z art. 12/3 ustawy',
      'poz. 12/3 wykazu',
      'umowa nr 12/2025 z dnia 1.02.2025 r.',
      'udział 1/2 w nieruchomości',
      '§ 3 ust. 1/2 umowy',
      'termin 12.03.2025',
      'Dz. U. z 2024 r. poz. 1234',
    ]) {
      expect(texts(detectParcels, t), t).toEqual([]);
    }
  });

  it('reads the label from the previous table cell', () => {
    const text = normalize('12/3, 12/4').text;
    const spans = detectParcels({
      text,
      tokens: tokenize(text),
      lexicon: emptyLexicon,
      profile: 'standard',
      lead: 'Nr działki ewidencyjnej',
    });
    expect(spans.map((s) => text.slice(s.start, s.end))).toEqual(['12/3', '12/4']);
    const none = detectParcels({
      text,
      tokens: tokenize(text),
      lexicon: emptyLexicon,
      profile: 'standard',
      lead: 'Udział',
    });
    expect(none).toEqual([]);
  });
});

describe('precincts and map sheets', () => {
  it('finds a precinct code and a name with inflection', async () => {
    const lex = await realLexicon();
    expect(texts(detectPrecincts, 'obręb ewidencyjny 0012', 'standard', lex)).toEqual(['0012']);
    expect(
      texts(detectPrecincts, 'położona w obrębie Nowej Wsi, gmina X', 'standard', lex),
    ).toEqual(['Nowej Wsi']);
    expect(texts(detectPrecincts, 'obręb Nowa Wieś Gmina Kamionka', 'standard', lex)).toEqual([
      'Nowa Wieś',
    ]);
  });

  it('links inflected precinct names to one key', async () => {
    const lex = await realLexicon();
    const key = (t: string) => {
      const n = normalize(t).text;
      return detectPrecincts({ text: n, tokens: tokenize(n), lexicon: lex, profile: 'standard' })[0]
        ?.key;
    };
    expect(key('obręb Nowa Wieś')).toBe(key('w obrębie Nowej Wsi'));
  });

  it('finds map sheets', () => {
    expect(texts(detectPrecincts, 'AM-3, ark. mapy 3, arkusz mapy nr 12')).toEqual([
      'AM-3',
      '3',
      '12',
    ]);
  });
});

describe('parcels in the pipeline', () => {
  it('replaces each parcel and leaves short numbers elsewhere alone', async () => {
    const { engine } = await import('./helpers');
    const e = await engine();
    const r = e.run([
      {
        name: 'a.txt',
        segments: [
          { id: '1', text: 'Dzierżawa obejmuje dz. nr 12/3, 12/4 i 15 w obrębie Nowa Wieś.' },
          { id: '2', text: 'Czynsz płatny w ciągu 15 dni. Działka 12/3 ma dostęp do drogi.' },
        ],
        warnings: [],
      },
    ]);
    const [a, b] = r.documents[0]!.segments;
    expect(a!.output).toBe(
      'Dzierżawa obejmuje dz. nr [DZIALKA_1], [DZIALKA_2] i [DZIALKA_3] w obrębie [OBREB_1].',
    );
    expect(b!.output).toBe('Czynsz płatny w ciągu 15 dni. Działka [DZIALKA_1] ma dostęp do drogi.');
    expect(r.documents[0]!.leaks).toEqual([]);
  });
});
