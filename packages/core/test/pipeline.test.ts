import { beforeAll, describe, expect, it } from 'vitest';
import { decryptMap, encryptMap, readMap, serializeMap, WrongPasswordError } from '../src/map';
import type { Engine } from '../src/pipeline';
import { restore } from '../src/restore';
import { AI_CHAT_PRESET, type DocumentModel } from '../src/types';
import { engine } from './helpers';

let e: Engine;
beforeAll(async () => {
  e = await engine();
});

function doc(name: string, ...paras: string[]): DocumentModel {
  return { name, segments: paras.map((text, i) => ({ id: `p${i}`, text })), warnings: [] };
}

function out(r: ReturnType<Engine['run']>, d = 0): string[] {
  return r.documents[d]!.segments.map((s) => s.output);
}

describe('pipeline', () => {
  it('links inflected forms of one person to one marker', () => {
    const r = e.run([
      doc(
        'a',
        'Jan Kowalski wniósł pozew.',
        'Sąd przesłuchał Kowalskiego.',
        'Kowalskiemu przysługuje zwrot.',
      ),
    ]);
    expect(out(r)).toEqual([
      '[OSOBA_1] wniósł pozew.',
      'Sąd przesłuchał [OSOBA_1].',
      '[OSOBA_1] przysługuje zwrot.',
    ]);
    expect(r.entities.filter((x) => x.type === 'PERSON')).toHaveLength(1);
  });

  it('keeps different people with the same surname apart', () => {
    const r = e.run([doc('a', 'Jan Nowak i Anna Nowak są małżeństwem.')]);
    expect(out(r)).toEqual(['[OSOBA_1] i [OSOBA_2] są małżeństwem.']);
  });

  it('propagates numbers written differently', () => {
    const r = e.run([doc('a', 'NIP 526-104-08-28.', 'Ten sam numer: 5261040828.')]);
    expect(out(r)).toEqual(['NIP [NIP_1].', 'Ten sam numer: [NIP_1].']);
  });

  it('propagates company names without the legal form', () => {
    const r = e.run([
      doc('a', 'Alfa Beta sp. z o.o. wezwała do zapłaty.', 'Alfa Beta nie odpowiedziała.'),
    ]);
    expect(out(r)).toEqual(['[FIRMA_1] wezwała do zapłaty.', '[FIRMA_1] nie odpowiedziała.']);
  });

  it('keeps markers stable across a batch of files', () => {
    const r = e.run(
      [doc('a', 'Powód Jan Kowalski.'), doc('b', 'Pozwany Piotr Nowak.', 'Kowalski wygrał.')],
      { mode: 'pseudonymize' },
    );
    expect(out(r, 0)).toEqual(['Powód [OSOBA_1].']);
    expect(out(r, 1)).toEqual(['Pozwany [OSOBA_2].', '[OSOBA_1] wygrał.']);
    expect(r.map?.entries.map((x) => x.tag)).toEqual(['OSOBA_1', 'OSOBA_2']);
  });

  it('supports initials, bars and removal', () => {
    const text = 'Jan Kowalski, PESEL 44051401359.';
    expect(out(e.run([doc('a', text)], { marker: 'initials' }))).toEqual([
      'J.K., PESEL [PESEL_1].',
    ]);
    expect(out(e.run([doc('a', text)], { marker: 'bar' }))).toEqual(['█████, PESEL █████.']);
    expect(out(e.run([doc('a', text)], { marker: 'remove' }))).toEqual([', PESEL .']);
  });

  it('replaces dates only in the strict profile, cities tied to a deal or person in both', () => {
    const text = 'Umowa z 3 marca 2021 r. zawarta w Krakowie.';
    expect(out(e.run([doc('a', text)]))).toEqual([
      'Umowa z 3 marca 2021 r. zawarta w [MIEJSCOWOSC_1].',
    ]);
    // A court named after its seat stays readable in the standard profile.
    const court = 'Sąd Rejonowy w Krakowie wydał wyrok.';
    expect(out(e.run([doc('a', court)]))).toEqual([court]);
    expect(out(e.run([doc('a', text)], { profile: 'strict' }))).toEqual([
      'Umowa z [DATA_1] zawarta w [MIEJSCOWOSC_1].',
    ]);
    expect(out(e.run([doc('a', text)], { profile: 'strict', keepYear: true }))).toEqual([
      'Umowa z [DATA_1 2021] zawarta w [MIEJSCOWOSC_1].',
    ]);
  });

  it('replaces case numbers only when asked', () => {
    const text = 'sygn. akt I C 123/20';
    expect(out(e.run([doc('a', text)]))).toEqual([text]);
    expect(out(e.run([doc('a', text)], { replaceCaseNumbers: true }))).toEqual([
      'sygn. akt [SYGNATURA_1]',
    ]);
  });

  it('applies user decisions: hide everywhere, not personal data, toggle', () => {
    const d = [doc('a', 'Ziutek przyszedł. Potem Ziutek wyszedł. Jan Kowalski został.')];
    const hidden = e.run(d, {}, [{ kind: 'hide', text: 'Ziutek', type: 'PERSON' }]);
    expect(out(hidden)).toEqual([
      '[OSOBA_1] przyszedł. Potem [OSOBA_1] wyszedł. [OSOBA_2] został.',
    ]);
    const ignored = e.run(d, {}, [{ kind: 'ignore', text: 'Jan Kowalski' }]);
    expect(out(ignored)).toEqual(['Ziutek przyszedł. Potem Ziutek wyszedł. Jan Kowalski został.']);
    const key = e.run(d).entities.find((x) => x.label === 'Jan Kowalski')!.key;
    const toggled = e.run(d, {}, [{ kind: 'toggle', key, enabled: false }]);
    expect(out(toggled)).toEqual(['Ziutek przyszedł. Potem Ziutek wyszedł. Jan Kowalski został.']);
  });

  it('reports residual originals through the gate', () => {
    // The user hid "Kowalski" but then marked one occurrence of a different form as not personal data.
    const d = [doc('a', 'Jan Kowalski podpisał.', 'Kowalskiego nie było.')];
    const r = e.run(d, {}, [{ kind: 'ignore', text: 'Kowalskiego' }]);
    expect(r.documents[0]!.leaks).toEqual([
      expect.objectContaining({ text: 'Kowalskiego', tag: 'OSOBA_1', paragraph: 2 }),
    ]);
  });

  it('gives an empty gate for a clean result', () => {
    const r = e.run([doc('a', 'Powód Jan Kowalski, PESEL 44051401359, tel. 501 234 567.')]);
    expect(r.documents[0]!.leaks).toEqual([]);
    expect(r.report.groups).toBe(3);
  });

  it('processes 100 pages in under 3 seconds', () => {
    const para =
      'Powód Jan Kowalski, PESEL 44051401359, zam. ul. Długa 5, 00-950 Warszawa, wnosi o zasądzenie od pozwanej ' +
      'Alfa Beta sp. z o.o. kwoty 1000 zł. Świadek Anna Nowak, tel. 501 234 567, potwierdziła, że Kowalski zapłacił. ';
    const paras = Array.from({ length: 1500 }, () => para);
    const total = paras.join('').length;
    expect(total).toBeGreaterThan(300_000);
    const t0 = performance.now();
    e.run([doc('big', ...paras)]);
    expect(performance.now() - t0).toBeLessThan(3000);
  });

  it('processes 100 pages of project documents with the AI chat preset in under 3 seconds', () => {
    const para =
      'Wydzierżawiający Jan Kowalski oddaje dz. nr 123/4, 123/5 i 130 w obrębie Nowa Wieś, gmina Kamionka, ' +
      'za czynsz 12 500,00 zł (słownie: dwanaście tysięcy pięćset złotych 00/100), znak RI.6733.5.2025, ' +
      'umowa nr 12/2025/BG, współrzędne 52.229676, 21.012229, moc 0,499 MWe, kara 10% wartości. ';
    const paras = Array.from({ length: 1500 }, () => para);
    expect(paras.join('').length).toBeGreaterThan(300_000);
    const t0 = performance.now();
    const r = e.run([doc('big', ...paras)], AI_CHAT_PRESET);
    expect(performance.now() - t0).toBeLessThan(3000);
    expect(r.documents[0]!.segments[0]!.output).toContain('[DZIALKA_1]');
  });
});

describe('map and restore', () => {
  it('restores markers and reports unknown ones', () => {
    const r = e.run([doc('a', 'Jan Kowalski, tel. 501 234 567.')], { mode: 'pseudonymize' });
    const res = restore('Pan [OSOBA_1] zadzwonił z [TELEFON_1]. [OSOBA_7] nie istnieje.', r.map!);
    expect(res.text).toBe('Pan Jan Kowalski zadzwonił z 501 234 567. [OSOBA_7] nie istnieje.');
    expect(res.restored).toBe(2);
    expect(res.unknown).toEqual(['[OSOBA_7]']);
  });

  it('encrypts and decrypts the map', async () => {
    const r = e.run([doc('a', 'Jan Kowalski.')], { mode: 'pseudonymize' });
    const enc = await encryptMap(r.map!, 'tajne hasło', 1000);
    expect(JSON.stringify(enc)).not.toContain('Kowalski');
    const dec = await decryptMap(enc, 'tajne hasło');
    expect(dec.entries[0]!.original).toBe('Jan Kowalski');
    await expect(decryptMap(enc, 'złe')).rejects.toBeInstanceOf(WrongPasswordError);
  });

  it('uses at least 600 000 PBKDF2 iterations by default', async () => {
    const r = e.run([doc('a', 'Jan Kowalski.')], { mode: 'pseudonymize' });
    const json = await serializeMap(r.map!, 'x');
    expect(JSON.parse(json).kdf.iterations).toBeGreaterThanOrEqual(600_000);
    const back = await readMap(json, 'x');
    expect(back.entries).toHaveLength(1);
  });

  it('does not produce a map in anonymisation mode', () => {
    expect(e.run([doc('a', 'Jan Kowalski.')]).map).toBeUndefined();
  });
});
