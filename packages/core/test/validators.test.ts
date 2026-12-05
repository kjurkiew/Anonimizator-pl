import { describe, expect, it } from 'vitest';
import {
  hasVinCheckDigit,
  isValidIban,
  isValidIdCard,
  isValidLuhn,
  isValidNip,
  isValidPesel,
  isValidRegon,
  validatePesel,
} from '../src/validators';
import {
  corrupt,
  formatIban,
  genIdCard,
  genLuhn,
  genNip,
  genNrb,
  genPesel,
  genRegon,
  rng,
} from '../src/testing/generators';

const r = rng(42);

describe('PESEL', () => {
  it('accepts a known valid number and decodes the date', () => {
    const info = validatePesel('44051401359');
    expect(info.valid).toBe(true);
    expect(info.birthDate).toEqual({ year: 1944, month: 5, day: 14 });
    expect(info.sex).toBe('M');
  });

  it('decodes the 2000s century code', () => {
    // 02 27 01 → 2002-07-01
    const base = '0227010000';
    const info = validatePesel(base + '0');
    expect(info.birthDate?.year).toBe(2002);
  });

  it('rejects impossible dates even with a matching checksum', () => {
    expect(isValidPesel('44023112342')).toBe(false); // 31 February
  });

  it('accepts generated numbers and rejects corrupted ones', () => {
    for (let i = 0; i < 500; i++) {
      const p = genPesel(r);
      expect(isValidPesel(p)).toBe(true);
      expect(isValidPesel(corrupt(p, r))).toBe(false);
    }
  });

  it('rejects wrong lengths', () => {
    expect(isValidPesel('4405140135')).toBe(false);
    expect(isValidPesel('440514013590')).toBe(false);
  });
});

describe('NIP', () => {
  it('accepts formats with dashes and the PL prefix', () => {
    expect(isValidNip('526-104-08-28')).toBe(true);
    expect(isValidNip('5261040828')).toBe(true);
    expect(isValidNip('PL5261040828')).toBe(true);
  });

  it('accepts generated and rejects corrupted numbers', () => {
    for (let i = 0; i < 500; i++) {
      const n = genNip(r);
      expect(isValidNip(n)).toBe(true);
      expect(isValidNip(corrupt(n, r))).toBe(false);
    }
  });
});

describe('REGON', () => {
  it('accepts 9 and 14 digit numbers', () => {
    for (let i = 0; i < 300; i++) {
      expect(isValidRegon(genRegon(r))).toBe(true);
      expect(isValidRegon(genRegon(r, true))).toBe(true);
    }
  });

  it('rejects corrupted numbers', () => {
    let rejected = 0;
    for (let i = 0; i < 300; i++) if (!isValidRegon(corrupt(genRegon(r), r))) rejected++;
    // Mod 11 with 10 → 0 lets a small share of single-digit errors through; that is a property of REGON.
    expect(rejected).toBeGreaterThan(270);
  });
});

describe('IBAN / NRB', () => {
  it('accepts a known Polish IBAN in all spellings', () => {
    expect(isValidIban('PL61 1090 1014 0000 0712 1981 2874')).toBe(true);
    expect(isValidIban('61109010140000071219812874')).toBe(true);
    expect(isValidIban('PL61109010140000071219812874')).toBe(true);
  });

  it('accepts a German IBAN', () => {
    expect(isValidIban('DE89 3704 0044 0532 0130 00')).toBe(true);
  });

  it('accepts generated and rejects corrupted numbers', () => {
    for (let i = 0; i < 300; i++) {
      const nrb = genNrb(r);
      expect(isValidIban(formatIban(nrb, true, true))).toBe(true);
      expect(isValidIban(corrupt(nrb, r))).toBe(false);
    }
  });

  it('rejects wrong country length', () => {
    expect(isValidIban('PL6110901014000007121981287')).toBe(false);
  });
});

describe('ID card', () => {
  it('accepts the textbook example', () => {
    expect(isValidIdCard('ABA300000')).toBe(true);
    expect(isValidIdCard('ABA 300000')).toBe(true);
    expect(isValidIdCard('ABA300001')).toBe(false);
  });

  it('accepts generated and rejects corrupted numbers', () => {
    for (let i = 0; i < 300; i++) {
      const id = genIdCard(r);
      expect(isValidIdCard(id)).toBe(true);
      expect(isValidIdCard(corrupt(id, r))).toBe(false);
    }
  });
});

describe('Luhn', () => {
  it('accepts a test card number', () => {
    expect(isValidLuhn('4111 1111 1111 1111')).toBe(true);
    expect(isValidLuhn('4111 1111 1111 1112')).toBe(false);
  });

  it('accepts generated numbers', () => {
    for (let i = 0; i < 200; i++) expect(isValidLuhn(genLuhn(r))).toBe(true);
  });
});

describe('VIN', () => {
  it('checks the North American check digit', () => {
    expect(hasVinCheckDigit('1M8GDM9AXKP042788')).toBe(true);
    expect(hasVinCheckDigit('1M8GDM9A1KP042788')).toBe(false);
  });
});
