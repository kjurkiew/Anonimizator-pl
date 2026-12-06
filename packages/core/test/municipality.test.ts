import { describe, expect, it } from 'vitest';
import { detectMunicipalities } from '../src/detectors/address';
import { AI_CHAT_PRESET } from '../src/types';
import { engine, realLexicon, texts } from './helpers';

describe('municipality detector', () => {
  it('finds names after gmina, its offices, sołectwo and powiat in the strict profile', async () => {
    const lex = await realLexicon();
    const find = (t: string) => texts(detectMunicipalities, t, 'strict', lex);
    expect(find('Inwestycja w gminie Nowa Wieś.')).toEqual(['Nowa Wieś']);
    expect(find('Urząd Gminy Kamionka, ul. Polna 1')).toEqual(['Kamionka']);
    expect(find('Wójt Gminy Zalesie wydał decyzję.')).toEqual(['Zalesie']);
    expect(find('Rada Gminy Kobylnica przyjęła plan.')).toEqual(['Kobylnica']);
    expect(find('Burmistrz Miasta i Gminy Płońsk')).toEqual(['Płońsk']);
    expect(find('sołectwo Dąbrówka')).toEqual(['Dąbrówka']);
    expect(find('powiat płoński')).toEqual(['płoński']);
    expect(find('w powiecie płońskim')).toEqual(['płońskim']);
    expect(find('na terenie gminy Stara Wieś, powiat płoński')).toEqual(['Stara Wieś', 'płoński']);
  });

  it('skips words that are not names', async () => {
    const lex = await realLexicon();
    const find = (t: string) => texts(detectMunicipalities, t, 'strict', lex);
    expect(find('Gmina oświadcza, że grunt jest wolny.')).toEqual([]);
    expect(find('Urząd Gminy Wydział Ochrony Środowiska')).toEqual([]);
    expect(find('Wójt Gminy w Kamionce')).toEqual([]);
  });

  it('does nothing in the standard profile', async () => {
    const lex = await realLexicon();
    expect(texts(detectMunicipalities, 'Urząd Gminy Kamionka', 'standard', lex)).toEqual([]);
  });

  it('shares one tag with the village, the precinct and inflected forms', async () => {
    const e = await engine();
    const r = e.run(
      [
        {
          name: 'a.txt',
          segments: [
            {
              id: '1',
              text: 'Działka położona w obrębie Nowej Wsi, gmina Nowa Wieś, powiat płoński.',
            },
            { id: '2', text: 'Urząd Gminy Nowa Wieś. W powiecie płońskim brak przeciwwskazań.' },
          ],
          warnings: [],
        },
      ],
      AI_CHAT_PRESET,
    );
    const out = r.documents[0]!.segments.map((s) => s.output);
    expect(out[0]).toBe(
      'Działka położona w obrębie [OBREB_1], gmina [OBREB_1], powiat [MIEJSCOWOSC_1].',
    );
    expect(out[1]).toBe('Urząd Gminy [OBREB_1]. W powiecie [MIEJSCOWOSC_1] brak przeciwwskazań.');
    expect(r.documents[0]!.leaks).toEqual([]);
  });
});
