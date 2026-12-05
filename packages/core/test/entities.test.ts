import { beforeAll, describe, expect, it } from 'vitest';
import type { Engine } from '../src/pipeline';
import type { EntityType } from '../src/types';
import { engine } from './helpers';

let e: Engine;
beforeAll(async () => {
  e = await engine();
});

function found(text: string, type: EntityType, profile: 'standard' | 'strict' = 'standard') {
  return e
    .detect(text, profile)
    .filter((s) => s.type === type && s.confidence >= 0.5)
    .map((s) => s.text);
}

describe('persons', () => {
  it('finds first name + surname in any case', () => {
    expect(found('Umowę zawarł Jan Kowalski z Anną Nowak.', 'PERSON')).toEqual([
      'Jan Kowalski',
      'Anną Nowak',
    ]);
    expect(found('Pozew przeciwko Piotrowi Wiśniewskiemu.', 'PERSON')).toEqual([
      'Piotrowi Wiśniewskiemu',
    ]);
  });

  it('finds two first names and a double surname', () => {
    expect(found('Pełnomocnik Anna Maria Nowak-Wiśniewska stawiła się.', 'PERSON')).toEqual([
      'Anna Maria Nowak-Wiśniewska',
    ]);
  });

  it('finds an initial and a surname', () => {
    expect(found('Pismo podpisał J. Kowalski.', 'PERSON')).toEqual(['J. Kowalski']);
  });

  it('finds a surname after a role trigger', () => {
    expect(found('Świadek Nowakowa zeznała, że pozwany Wilk był obecny.', 'PERSON')).toEqual([
      'Nowakowa',
      'Wilk',
    ]);
  });

  it('finds an unknown name after a trigger', () => {
    expect(found('Świadek Zdzisław Brzęczyszczykiewicz zeznał.', 'PERSON')).toEqual([
      'Zdzisław Brzęczyszczykiewicz',
    ]);
  });

  it('skips common-word surnames without a first name or trigger', () => {
    expect(found('W lesie był Wilk i Zając.', 'PERSON')).toEqual([]);
    expect(found('Jan Wilk przyszedł.', 'PERSON')).toEqual(['Jan Wilk']);
  });

  it('does not take courts and institutions for persons', () => {
    expect(
      found('Sąd Rejonowy dla Warszawy-Mokotowa w Warszawie, Wydział Cywilny.', 'PERSON'),
    ).toEqual([]);
    expect(found('Skarb Państwa reprezentowany przez Prokuratorię Generalną.', 'PERSON')).toEqual(
      [],
    );
  });

  it('handles upper-case names', () => {
    expect(found('Powód: JAN KOWALSKI', 'PERSON')).toEqual(['JAN KOWALSKI']);
  });

  it('finds the plural family form', () => {
    expect(found('Państwo Nowakowie wnieśli opłatę.', 'PERSON')).toEqual(['Nowakowie']);
  });
});

describe('addresses', () => {
  it('finds a street address with postal code and city', () => {
    expect(found('zam. ul. Jana Pawła II 15/3, 00-950 Warszawa, PESEL', 'ADDRESS')).toEqual([
      'ul. Jana Pawła II 15/3, 00-950 Warszawa',
    ]);
  });

  it('finds addresses with apartment numbers and numbered streets', () => {
    expect(found('mieszka przy al. 3 Maja 7 m. 12 w Krakowie', 'ADDRESS')).toEqual([
      'al. 3 Maja 7 m. 12',
    ]);
    expect(found('os. Tysiąclecia 45A', 'ADDRESS')).toEqual(['os. Tysiąclecia 45A']);
  });

  it('finds postal code + city alone', () => {
    expect(found('Adres: 31-042 Kraków.', 'ADDRESS')).toEqual(['31-042 Kraków']);
  });

  it('finds known streets after "przy"', () => {
    expect(found('mieszka przy Marszałkowskiej 10/5.', 'ADDRESS')).toEqual([
      'Marszałkowskiej 10/5',
    ]);
  });
});

describe('companies', () => {
  it('finds names with legal forms', () => {
    expect(found('Umowa z Alfa Beta sp. z o.o. z siedzibą w Gdańsku.', 'COMPANY')).toEqual([
      'Alfa Beta sp. z o.o.',
    ]);
    expect(found('Bank Przykładowy S.A. udzielił kredytu.', 'COMPANY')).toEqual([
      'Bank Przykładowy S.A.',
    ]);
    expect(found('pozwana spółka „Kowalski i Wspólnicy” sp.j. odmówiła', 'COMPANY')).toEqual([
      '„Kowalski i Wspólnicy” sp.j.',
    ]);
  });

  it('finds business prefixes', () => {
    expect(found('P.H.U. Marex prowadzi sklep.', 'COMPANY')).toEqual(['P.H.U. Marex']);
    expect(found('Darowizna dla Fundacji Dobre Serce w Opolu.', 'COMPANY')).toEqual([
      'Fundacji Dobre Serce',
    ]);
    expect(found('Spółdzielnia Mieszkaniowa Zielone Wzgórze wezwała', 'COMPANY')).toEqual([
      'Spółdzielnia Mieszkaniowa Zielone Wzgórze',
    ]);
  });
});

describe('cities in the strict profile', () => {
  it('finds inflected city names', () => {
    expect(
      found('Sąd Okręgowy w Krakowie i Sąd Rejonowy w Zielonej Górze.', 'CITY', 'strict'),
    ).toEqual(['Krakowie', 'Zielonej Górze']);
    expect(found('Sąd Okręgowy w Krakowie.', 'CITY')).toEqual([]);
  });
});
