import { describe, expect, it } from 'vitest';
import { findConfidential, scanDocument } from '../src/confidential';
import { engine } from './helpers';

describe('confidentiality markings', () => {
  it('finds each marking', () => {
    for (const t of [
      'POUFNE',
      'Ściśle poufne',
      'stanowi tajemnicę przedsiębiorstwa',
      'klauzula poufności',
      'umowa o zachowaniu poufności',
      'informacje poufne',
      'zgodnie z NDA',
      'Confidential',
      'non-disclosure agreement',
      'nie mogą być udostępniane osobom trzecim',
      'do zachowania poufnego charakteru informacji',
      'dokumentów poufnych',
    ]) {
      expect(findConfidential(`Uwaga: ${t}.`).length, t).toBe(1);
    }
  });

  it('ignores similar words', () => {
    for (const t of [
      'zaufanie',
      'kanda',
      'agenda',
      'nda',
      'przedsiębiorstwo wodne',
      'dane osobowe',
    ]) {
      expect(findConfidential(t), t).toEqual([]);
    }
  });

  it('reports paragraphs and the file name', () => {
    const marks = scanDocument('Oferta_POUFNE.docx', [
      { id: 'a', text: 'Wstęp.' },
      { id: 'b', text: 'Informacje stanowią tajemnicę przedsiębiorstwa.' },
    ]);
    expect(marks.map((m) => [m.paragraph, m.text])).toEqual([
      [0, 'POUFNE'],
      [2, 'tajemnicę przedsiębiorstwa'],
    ]);
  });

  it('goes into the result and the report without changing the text', async () => {
    const e = await engine();
    const text = 'Dokument ściśle poufny. Klauzula poufności obowiązuje.';
    const r = e.run([{ name: 'a.txt', segments: [{ id: '1', text }], warnings: [] }]);
    expect(r.documents[0]!.segments[0]!.output).toBe(text);
    expect(r.documents[0]!.confidential).toHaveLength(2);
    expect(r.report.confidential).toBe(2);
    const off = e.run([{ name: 'a.txt', segments: [{ id: '1', text }], warnings: [] }], {
      warnConfidential: false,
    });
    expect(off.report.confidential).toBe(0);
  });
});
