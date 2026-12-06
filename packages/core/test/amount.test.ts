import { describe, expect, it } from 'vitest';
import { amountKey, detectAmounts } from '../src/detectors/amount';
import { readSpelledAmount } from '../src/detectors/amount-words';
import { normalize } from '../src/normalize';
import { tokenize } from '../src/tokenize';
import { AI_CHAT_PRESET } from '../src/types';
import { emptyLexicon, engine, texts } from './helpers';

function keys(text: string) {
  const n = normalize(text).text;
  return detectAmounts({
    text: n,
    tokens: tokenize(n),
    lexicon: emptyLexicon,
    profile: 'strict',
  }).map((s) => [n.slice(s.start, s.end), s.key]);
}

describe('amount detector', () => {
  it('finds amounts in common formats', () => {
    for (const t of [
      '1 250 000,00 zł',
      '1.250.000,00 PLN',
      '150 tys. zł',
      '2,5 mln zł',
      'EUR 10 000',
      '10 000 euro',
      '450 zł/t',
      '320 zł/MWh',
      '12 000,00 zł netto',
      '14 760,00 zł brutto',
      '99,99 USD',
    ]) {
      expect(texts(detectAmounts, `Kwota ${t} płatna przelewem.`), t).toEqual([t]);
    }
  });

  it('keeps percentages and numbers without a currency', () => {
    for (const t of [
      'kara umowna 0,5% wynagrodzenia',
      'kara 10 % za każdy dzień',
      'powierzchnia 1 250 m2',
      'w terminie 14 dni',
      'umowa nr 12/2025',
    ]) {
      expect(texts(detectAmounts, t), t).toEqual([]);
    }
  });

  it('gives the same key to the same value written differently', () => {
    const k = keys('150 tys. zł, 150 000,00 zł, 150.000,00 PLN, 150000 złotych');
    expect(new Set(k.map((x) => x[1])).size).toBe(1);
    expect(k[0]![1]).toBe(amountKey(150000, 'PLN'));
    expect(keys('450 zł/t')[0]![1]).not.toBe(keys('450 zł')[0]![1]);
  });

  it('links the amount spelled out to the figure', () => {
    const k = keys(
      'Czynsz wynosi 150 000,00 zł (słownie: sto pięćdziesiąt tysięcy złotych 00/100) rocznie.',
    );
    expect(k.map((x) => x[0])).toEqual([
      '150 000,00 zł',
      'sto pięćdziesiąt tysięcy złotych 00/100',
    ]);
    expect(k[0]![1]).toBe(k[1]![1]);
  });

  it('reads a spelled-out amount on its own', () => {
    const k = keys('Kaucja, słownie: dwa tysiące pięćset złotych, płatna z góry.');
    expect(k).toEqual([['dwa tysiące pięćset złotych', amountKey(2500, 'PLN')]]);
  });
});

describe('spelled-out numerals', () => {
  it.each([
    ['sto pięćdziesiąt tysięcy złotych 00/100', 150000],
    ['jeden milion dwieście pięćdziesiąt tysięcy złotych', 1250000],
    ['dwa miliony złotych', 2000000],
    ['tysiąc dwieście złotych pięćdziesiąt groszy', 1200.5],
    ['dziewięćset dziewięćdziesiąt dziewięć złotych 99/100', 999.99],
  ])('%s', (text, value) => {
    expect(readSpelledAmount(text).value).toBeCloseTo(value, 2);
  });

  it('stops at the first other word', () => {
    const r = readSpelledAmount('sto złotych rocznie i dalej');
    expect(r.length).toBe('sto złotych'.length);
  });
});

describe('amounts in the pipeline', () => {
  const doc = (text: string) => [{ name: 'a.txt', segments: [{ id: '1', text }], warnings: [] }];
  const text = 'Czynsz 150 000,00 zł (słownie: sto pięćdziesiąt tysięcy złotych 00/100), kara 10%.';

  it('leaves amounts in the standard profile and hides them in the strict one', async () => {
    const e = await engine();
    expect(e.run(doc(text)).documents[0]!.segments[0]!.output).toBe(text);
    expect(e.run(doc(text), { profile: 'strict' }).documents[0]!.segments[0]!.output).toBe(
      'Czynsz [KWOTA_1] (słownie: [KWOTA_1]), kara 10%.',
    );
    expect(e.run(doc(text), { hideAmounts: true }).documents[0]!.segments[0]!.output).toContain(
      '[KWOTA_1]',
    );
    expect(
      e.run(doc(text), { profile: 'strict', hideAmounts: false }).documents[0]!.segments[0]!.output,
    ).toContain('150 000,00 zł');
  });

  it('uses one tag for the same amount across the batch', async () => {
    const e = await engine();
    const r = e.run(
      [
        { name: 'a.txt', segments: [{ id: '1', text: 'Cena 150 tys. zł netto.' }], warnings: [] },
        { name: 'b.txt', segments: [{ id: '1', text: 'Cena 150 000,00 zł.' }], warnings: [] },
      ],
      AI_CHAT_PRESET,
    );
    expect(r.documents.map((d) => d.segments[0]!.output)).toEqual([
      'Cena [KWOTA_1].',
      'Cena [KWOTA_1].',
    ]);
  });
});
