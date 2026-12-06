import { describe, expect, it } from 'vitest';
import { detectReferences } from '../src/detectors/reference';
import { normalize } from '../src/normalize';
import { tokenize } from '../src/tokenize';
import { emptyLexicon, engine, run, texts } from './helpers';

describe('reference detector', () => {
  it('finds JRWA references without a label', () => {
    expect(
      texts(
        detectReferences,
        'W odpowiedzi na pismo RI.6733.5.2025 oraz WOŚ-II.6220.12.2024.AB i GKN.6621.1.2026.JK.',
      ),
    ).toEqual(['RI.6733.5.2025', 'WOŚ-II.6220.12.2024.AB', 'GKN.6621.1.2026.JK']);
    expect(run(detectReferences, 'pismo RI.6733.5.2025')[0]!.confidence).toBeLessThan(0.9);
  });

  it('finds numbers after a label, with inflection', () => {
    for (const [t, want] of [
      ['znak: RI.6733.5.2025', 'RI.6733.5.2025'],
      ['znak sprawy OS.6220.3.2025', 'OS.6220.3.2025'],
      ['Nasz znak: ZP/14/2025', 'ZP/14/2025'],
      ['Wasz znak: DT-12/2025', 'DT-12/2025'],
      ['decyzja nr 45/2025', '45/2025'],
      ['decyzją nr 45/2025', '45/2025'],
      ['postanowienia nr P-7/2025', 'P-7/2025'],
      ['umowa nr 12/2025/BG', '12/2025/BG'],
      ['umowy dzierżawy nr UD/3/2025,', 'UD/3/2025'],
      ['UMOWA DZIERŻAWY GRUNTU nr UD/3/2025', 'UD/3/2025'],
      ['wniosek nr WP/123456/2025.', 'WP/123456/2025'],
      ['nr wniosku WP/123456/2025', 'WP/123456/2025'],
      ['warunki przyłączenia nr WP/0042/2025', 'WP/0042/2025'],
      ['warunków przyłączenia nr WP/0042/2025', 'WP/0042/2025'],
      ['umowa o przyłączenie nr UP/12/2025', 'UP/12/2025'],
      ['umowy o dofinansowanie nr 2025/0123/OZE/D', '2025/0123/OZE/D'],
    ]) {
      expect(texts(detectReferences, `Dotyczy: ${t} z dnia 3.03.2025 r.`), t).toEqual([want]);
    }
  });

  it('leaves court case numbers, dates and plain words alone', () => {
    for (const t of [
      'sygn. akt I C 123/20',
      'umowa z dnia 1.02.2025 r.',
      'umowa nr z dnia 12.03.2025',
      'zgodnie z art. 12/3 ustawy',
      'numer konta w banku',
      'znak towarowy firmy',
    ]) {
      expect(texts(detectReferences, t), t).toEqual([]);
    }
  });

  it('reads the label from the previous table cell', () => {
    const text = normalize('UD/3/2025').text;
    const spans = detectReferences({
      text,
      tokens: tokenize(text),
      lexicon: emptyLexicon,
      profile: 'standard',
      lead: 'Numer umowy',
    });
    expect(spans.map((s) => text.slice(s.start, s.end))).toEqual(['UD/3/2025']);
  });

  it('keeps case numbers as CASE_NUMBER in the pipeline', async () => {
    const e = await engine();
    const r = e.run(
      [
        {
          name: 'a.txt',
          segments: [{ id: '1', text: 'Sprawa o sygn. akt I C 123/20, znak: RI.6733.5.2025.' }],
          warnings: [],
        },
      ],
      { replaceCaseNumbers: true },
    );
    expect(r.documents[0]!.segments[0]!.output).toBe(
      'Sprawa o sygn. akt [SYGNATURA_1], znak: [ZNAK_1].',
    );
  });
});
