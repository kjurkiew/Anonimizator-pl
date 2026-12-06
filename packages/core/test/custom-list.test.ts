import { describe, expect, it } from 'vitest';
import {
  emptyList,
  InvalidListError,
  isEncryptedList,
  listToDecisions,
  mergeList,
  readList,
  serializeList,
} from '../src/custom-list';
import { readMap, WrongPasswordError } from '../src/map';
import { engine } from './helpers';

const list = mergeList(emptyList(), [
  { kind: 'hide', text: 'Projekt Zefir', type: 'TERM' },
  { kind: 'hide', text: 'Zbigniew Kwiatkowski', type: 'PERSON' },
  { kind: 'hide', text: 'Nowa Wieś', type: 'CITY' },
  { kind: 'ignore', text: 'Fermentor' },
]);

describe('custom list file', () => {
  it('round-trips a plain list', async () => {
    const json = await serializeList(list);
    expect(isEncryptedList(json)).toBe(false);
    expect(await readList(json)).toEqual(list);
  });

  it('round-trips an encrypted list and rejects a wrong password', async () => {
    const json = await serializeList(list, 'hasło listy', 1000);
    expect(isEncryptedList(json)).toBe(true);
    expect(json).not.toContain('Zefir');
    expect(await readList(json, 'hasło listy')).toEqual(list);
    await expect(readList(json, 'złe')).rejects.toBeInstanceOf(WrongPasswordError);
    await expect(readList(json)).rejects.toBeInstanceOf(WrongPasswordError);
  });

  it('rejects other files', async () => {
    await expect(readList('nie json')).rejects.toBeInstanceOf(InvalidListError);
    await expect(readList('{"format":"inny"}')).rejects.toBeInstanceOf(InvalidListError);
    await expect(
      readList(JSON.stringify({ ...emptyList(), hide: [{ text: 'x', type: 'NIEZNANY' }] })),
    ).rejects.toBeInstanceOf(InvalidListError);
  });

  it('does not read a list as a map', async () => {
    await expect(readMap(await serializeList(list))).rejects.toThrow();
  });

  it('merges decisions, the later one wins', () => {
    const merged = mergeList(list, [
      { kind: 'ignore', text: 'projekt zefir' },
      { kind: 'hide', text: 'Fermentor', type: 'TERM' },
      { kind: 'toggle', key: 'x', enabled: false },
    ]);
    expect(merged.hide.map((h) => h.text)).toEqual([
      'Zbigniew Kwiatkowski',
      'Nowa Wieś',
      'Fermentor',
    ]);
    expect(merged.ignore).toEqual(['projekt zefir']);
  });
});

describe('custom list in the pipeline', () => {
  it('hides phrases with inflection and ignores listed words', async () => {
    const e = await engine();
    const r = e.run(
      [
        {
          name: 'a.txt',
          segments: [
            { id: '1', text: 'Projekt Zefir prowadzi Zbigniew Kwiatkowski.' },
            { id: '2', text: 'Umowę ze Zbigniewem Kwiatkowskim zawarto w Nowej Wsi.' },
            { id: '3', text: 'Pismo do Kwiatkowskiego w sprawie projektu.' },
          ],
          warnings: [],
        },
      ],
      {},
      listToDecisions(list),
    );
    expect(r.documents[0]!.segments.map((s) => s.output)).toEqual([
      '[NAZWA_1] prowadzi [OSOBA_1].',
      'Umowę ze [OSOBA_1] zawarto w [MIEJSCOWOSC_1].',
      'Pismo do [OSOBA_1] w sprawie projektu.',
    ]);
    expect(r.documents[0]!.leaks).toEqual([]);
  });
});
