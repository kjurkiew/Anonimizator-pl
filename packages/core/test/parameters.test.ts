import { describe, expect, it } from 'vitest';
import { detectFarmerIds, detectParameters } from '../src/detectors/parameters';
import { normalize } from '../src/normalize';
import { tokenize } from '../src/tokenize';
import { AI_CHAT_PRESET } from '../src/types';
import { emptyLexicon, engine, texts } from './helpers';

describe('installation parameters', () => {
  it('finds power, energy, flow and volume', () => {
    for (const t of [
      '0,499 MWe',
      '1 MW',
      '500 kWe',
      '49,9 kWp',
      '4 000 MWh/rok',
      '250 Nm3/h',
      '12 000 t/rok',
      '2 500 m3',
    ]) {
      expect(texts(detectParameters, `Instalacja o parametrach ${t}.`), t).toEqual([t]);
    }
  });

  it('ignores amounts, years and plain numbers', () => {
    for (const t of ['320 zł/MWh', 'w 2025 r.', 'pozycja 12', 'kWh zużyte']) {
      expect(texts(detectParameters, t), t).toEqual([]);
    }
  });

  it('is replaced only with the option on, also in the AI preset', async () => {
    const e = await engine();
    const doc = [{ name: 'a.txt', segments: [{ id: '1', text: 'Moc 0,499 MWe.' }], warnings: [] }];
    expect(e.run(doc, AI_CHAT_PRESET).documents[0]!.segments[0]!.output).toBe('Moc 0,499 MWe.');
    expect(
      e.run(doc, { ...AI_CHAT_PRESET, hideParameters: true }).documents[0]!.segments[0]!.output,
    ).toBe('Moc [PARAMETR_1].');
  });
});

describe('farmer number', () => {
  it('finds 9 digits after a label', () => {
    expect(texts(detectFarmerIds, 'numer identyfikacyjny producenta 061234567')).toEqual([
      '061234567',
    ]);
    expect(texts(detectFarmerIds, 'nr producenta: 061 234 567')).toEqual(['061 234 567']);
    expect(texts(detectFarmerIds, 'Nr EP 061234567')).toEqual(['061234567']);
  });

  it('needs the label', () => {
    expect(texts(detectFarmerIds, 'numer 061234567')).toEqual([]);
    expect(texts(detectFarmerIds, 'step 061234567')).toEqual([]);
  });

  it('reads the label from the previous table cell', () => {
    const text = normalize('061234567').text;
    expect(
      detectFarmerIds({
        text,
        tokens: tokenize(text),
        lexicon: emptyLexicon,
        profile: 'standard',
        lead: 'Numer identyfikacyjny producenta',
      }),
    ).toHaveLength(1);
  });
});
