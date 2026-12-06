import { describe, expect, it } from 'vitest';
import { AI_CHAT_PRESET, type DocumentModel } from '../src/types';
import { engine } from './helpers';

const doc = (name: string, text: string): DocumentModel => ({
  name,
  segments: [{ id: '1', text }],
  warnings: [],
});

describe('output file name', () => {
  it('replaces data found in the name, also without diacritics', async () => {
    const e = await engine();
    const r = e.run(
      [
        doc(
          'Umowa_dzierzawy_Kowalski_Nowa_Wies.docx',
          'Wydzierżawiający Jan Kowalski, zam. w miejscowości Nowa Wieś, oddaje grunt w dzierżawę.',
        ),
      ],
      AI_CHAT_PRESET,
    );
    const d = r.documents[0]!;
    expect(d.outputName).toBe('Umowa_dzierzawy_OSOBA_1_MIEJSCOWOSC_1');
    expect(d.segments).toHaveLength(1);
    expect(d.leaks).toEqual([]);
  });

  it('finds data that only the name contains', async () => {
    const e = await engine();
    const r = e.run([doc('Pismo-Anna-Nowak.txt', 'Treść bez nazwisk.')]);
    expect(r.documents[0]!.outputName).toBe('Pismo-OSOBA_1');
  });

  it('keeps the name when nothing is found and gives a neutral name on request', async () => {
    const e = await engine();
    const docs = [doc('Protokol.txt', 'Treść.'), doc('Umowa_Kowalski.docx', 'Jan Kowalski.')];
    expect(e.run(docs).documents.map((d) => d.outputName)).toEqual(['Protokol', 'Umowa_OSOBA_1']);
    expect(e.run(docs, { fileName: 'neutral' }).documents.map((d) => d.outputName)).toEqual([
      'dokument-1',
      'dokument-2',
    ]);
  });
});

describe('fragment check', () => {
  it('finds a residual form in a copied fragment and skips markers', async () => {
    const e = await engine();
    e.run([doc('a.txt', 'Powód Jan Kowalski, PESEL 44051401359.')]);
    expect(e.checkFragment('Powód [OSOBA_1], PESEL [PESEL_1].')).toEqual([]);
    const leaks = e.checkFragment('Wezwanie dla Kowalskiego, nr 4405 1401 359.');
    expect(leaks.map((l) => l.text)).toEqual(['Kowalskiego', '4405 1401 359']);
  });
});
