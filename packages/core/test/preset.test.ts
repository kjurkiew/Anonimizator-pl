import { describe, expect, it } from 'vitest';
import { restore } from '../src/restore';
import { AI_CHAT_PRESET, amountsHidden, CATEGORY_OF, LABEL_OF, TAG_OF } from '../src/types';
import { TYPE_PRIORITY } from '../src/resolve';
import { engine } from './helpers';

const text =
  'Umowa dzierżawy nr UD/3/2025 zawarta między Janem Kowalskim a Zielona Energia sp. z o.o. ' +
  'Przedmiot: dz. nr 123/4 i 123/5, obręb 0012, gmina Nowa Wieś, współrzędne 52.229676, 21.012229. ' +
  'Czynsz 12 500,00 zł rocznie, kara umowna 10%. Znak sprawy RI.6733.5.2025. Moc 0,499 MWe. ' +
  'Numer identyfikacyjny producenta 061234567.';

describe('AI chat preset', () => {
  it('is the strict profile with amounts, case numbers and a cleaned file name', () => {
    expect(AI_CHAT_PRESET).toMatchObject({
      profile: 'strict',
      hideAmounts: true,
      replaceCaseNumbers: true,
      fileName: 'replace',
      warnConfidential: true,
      hideParameters: false,
    });
    expect(amountsHidden({ profile: 'standard' })).toBe(false);
    expect(amountsHidden({ profile: 'strict' })).toBe(true);
  });

  it('replaces every project datum except parameters and percentages', async () => {
    const e = await engine();
    const r = e.run(
      [{ name: 'Dzierzawa_Kowalski.docx', segments: [{ id: '1', text }], warnings: [] }],
      AI_CHAT_PRESET,
    );
    const out = r.documents[0]!.segments[0]!.output;
    expect(out).toBe(
      'Umowa dzierżawy nr [ZNAK_1] zawarta między [OSOBA_1] a [FIRMA_1] ' +
        'Przedmiot: dz. nr [DZIALKA_1] i [DZIALKA_2], obręb [OBREB_1], gmina [MIEJSCOWOSC_1], współrzędne [WSPOLRZEDNE_1]. ' +
        'Czynsz [KWOTA_1] rocznie, kara umowna 10%. Znak sprawy [ZNAK_2]. Moc 0,499 MWe. ' +
        'Numer identyfikacyjny producenta [PRODUCENT_1].',
    );
    expect(r.documents[0]!.outputName).toBe('Dzierzawa_OSOBA_1');
  });

  it('restores the new tags from the map', async () => {
    const e = await engine();
    const r = e.run([{ name: 'a.txt', segments: [{ id: '1', text }], warnings: [] }], {
      ...AI_CHAT_PRESET,
      mode: 'pseudonymize',
    });
    const types = new Set(r.map!.entries.map((x) => x.type));
    for (const t of ['PARCEL', 'PRECINCT', 'AMOUNT', 'REFERENCE', 'COORDINATES', 'FARMER_ID'])
      expect(types.has(t as never), t).toBe(true);
    const back = restore(r.documents[0]!.segments[0]!.output, r.map!);
    expect(back.text).toBe(text);
  });

  it('has every new type in every type map', () => {
    for (const t of Object.keys(CATEGORY_OF) as Array<keyof typeof CATEGORY_OF>) {
      expect(TAG_OF[t], t).toBeTruthy();
      expect(LABEL_OF[t], t).toBeTruthy();
      expect(TYPE_PRIORITY[t], t).toBeTypeOf('number');
    }
  });
});
