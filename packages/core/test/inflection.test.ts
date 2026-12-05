import { describe, expect, it } from 'vitest';
import { generateForms } from '../src/inflection';
import { realLexicon } from './helpers';

/** form → expected lemma, for surnames and first names in the sample dictionary. */
const SURNAME_PAIRS: Array<[string, string]> = [
  ['Kowalskiego', 'Kowalski'],
  ['Kowalskiemu', 'Kowalski'],
  ['Kowalskim', 'Kowalski'],
  ['Kowalscy', 'Kowalski'],
  ['Kowalskich', 'Kowalski'],
  ['Kowalskiej', 'Kowalska'],
  ['Kowalską', 'Kowalska'],
  ['Nowicka', 'Nowicka'],
  ['Nowickiej', 'Nowicka'],
  ['Zawadzkiego', 'Zawadzki'],
  ['Zawadzcy', 'Zawadzki'],
  ['Nowaka', 'Nowak'],
  ['Nowakowi', 'Nowak'],
  ['Nowakiem', 'Nowak'],
  ['Nowaku', 'Nowak'],
  ['Nowakowie', 'Nowak'],
  ['Nowaków', 'Nowak'],
  ['Kowalczyka', 'Kowalczyk'],
  ['Mazurze', 'Mazur'],
  ['Wróbla', 'Wróbel'],
  ['Dudka', 'Dudek'],
  ['Stępnia', 'Stępień'],
  ['Stępniowi', 'Stępień'],
  ['Kozła', 'Kozieł'],
  ['Zaręby', 'Zaręba'],
  ['Zarębie', 'Zaręba'],
  ['Zarębą', 'Zaręba'],
  ['Dudzie', 'Duda'],
  ['Koniecznego', 'Konieczny'],
  ['Koniecznej', 'Konieczna'],
  ['Nowakowej', 'Nowakowa'],
  ['Woźniaka', 'Woźniak'],
  ['Kaczmarkowi', 'Kaczmarek'],
  ['Wieczorka', 'Wieczorek'],
  ['Królowi', 'Król'],
  ['Szulca', 'Szulc'],
  ['Mroza', 'Mróz'],
];

const FIRST_PAIRS: Array<[string, string]> = [
  ['Jana', 'Jan'],
  ['Janowi', 'Jan'],
  ['Janem', 'Jan'],
  ['Janie', 'Jan'],
  ['Piotra', 'Piotr'],
  ['Piotrze', 'Piotr'],
  ['Pawła', 'Paweł'],
  ['Pawle', 'Paweł'],
  ['Marka', 'Marek'],
  ['Markiem', 'Marek'],
  ['Tomaszowi', 'Tomasz'],
  ['Tomaszu', 'Tomasz'],
  ['Andrzeja', 'Andrzej'],
  ['Jerzego', 'Jerzy'],
  ['Antoniemu', 'Antoni'],
  ['Wojciechu', 'Wojciech'],
  ['Grzegorzu', 'Grzegorz'],
  ['Kuby', 'Kuba'],
  ['Anny', 'Anna'],
  ['Annie', 'Anna'],
  ['Annę', 'Anna'],
  ['Anną', 'Anna'],
  ['Agnieszki', 'Agnieszka'],
  ['Agnieszce', 'Agnieszka'],
  ['Oldze', 'Olga'],
  ['Marcie', 'Marta'],
  ['Beacie', 'Beata'],
  ['Barbarze', 'Barbara'],
  ['Marii', 'Maria'],
  ['Alicji', 'Alicja'],
  ['Urszuli', 'Urszula'],
  ['Mai', 'Maja'],
  ['Wandzie', 'Wanda'],
  ['Elżbiecie', 'Elżbieta'],
  ['Jadwidze', 'Jadwiga'],
];

describe('lemmatisation with the dictionary', () => {
  it.each(SURNAME_PAIRS)('%s → %s (surname)', async (form, lemma) => {
    const lex = await realLexicon();
    expect(lex.analyze(form).surname?.lemma).toBe(lemma);
  });

  it.each(FIRST_PAIRS)('%s → %s (first name)', async (form, lemma) => {
    const lex = await realLexicon();
    expect(lex.analyze(form).first?.lemma).toBe(lemma);
  });

  it('works for upper-case text', async () => {
    const lex = await realLexicon();
    expect(lex.analyze('KOWALSKIEGO').surname?.lemma).toBe('Kowalski');
  });

  it('guesses unknown surnames from typical endings', async () => {
    const lex = await realLexicon();
    const a = lex.analyze('Brzęczyszczykiewiczowi');
    expect(a.surname?.lemma).toBe('Brzęczyszczykiewicz');
    expect(a.surname?.known).toBe(false);
  });

  it('marks surnames that are common words', async () => {
    const lex = await realLexicon();
    expect(lex.analyze('Wilk').surname?.commonWord).toBe(true);
    expect(lex.analyze('Nowak').surname?.commonWord).toBe(false);
  });

  it('does not take institutions and regional adjectives for names', async () => {
    const lex = await realLexicon();
    for (const w of ['Sąd', 'Rejonowy', 'Warszawskiego', 'Polskiej', 'Skarb'])
      expect(lex.analyze(w)).toEqual({});
  });
});

describe('generation', () => {
  it('generates the masculine adjectival paradigm', () => {
    expect(generateForms('Kowalski', { gender: 'm', surname: true })).toEqual(
      expect.arrayContaining([
        'Kowalski',
        'Kowalskiego',
        'Kowalskiemu',
        'Kowalskim',
        'Kowalscy',
        'Kowalskich',
        'Kowalskimi',
      ]),
    );
  });

  it('generates feminine adjectival forms', () => {
    expect(generateForms('Kowalska', { gender: 'f', surname: true }).sort()).toEqual(
      ['Kowalska', 'Kowalskiej', 'Kowalską'].sort(),
    );
  });

  it('keeps feminine consonant surnames indeclinable', () => {
    expect(generateForms('Nowak', { gender: 'f', surname: true })).toEqual(['Nowak']);
  });

  it('generates mobile e forms', () => {
    expect(generateForms('Marek', { gender: 'm', surname: false })).toEqual(
      expect.arrayContaining(['Marka', 'Markowi', 'Markiem', 'Marku']),
    );
    expect(generateForms('Wróbel', { gender: 'm', surname: true })).toEqual(
      expect.arrayContaining(['Wróbla', 'Wróblowi', 'Wróblem']),
    );
  });

  it('generates plural family forms only for surnames', () => {
    expect(generateForms('Nowak', { gender: 'm', surname: true })).toContain('Nowakowie');
    expect(generateForms('Jan', { gender: 'm', surname: false })).not.toContain('Janowie');
  });

  it('generates locative with consonant alternation', () => {
    expect(generateForms('Piotr', { gender: 'm', surname: false })).toContain('Piotrze');
    expect(generateForms('Agnieszka', { gender: 'f', surname: false })).toContain('Agnieszce');
  });
});
