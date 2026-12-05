import { describe, expect, it } from 'vitest';
import { detectEmail, detectIp, detectPhone, detectUrl } from '../src/detectors/contact';
import { detectCaseNumbers, detectDates } from '../src/detectors/dates';
import {
  detectCard,
  detectIban,
  detectIdCard,
  detectKrs,
  detectLandRegistry,
  detectNip,
  detectPassport,
  detectPesel,
  detectPlate,
  detectRegon,
  detectVin,
} from '../src/detectors/identifiers';
import { formatNip, genNip, genPesel, genRegon, rng } from '../src/testing/generators';
import { run, texts } from './helpers';

const r = rng(7);

describe('identifier detectors', () => {
  it('finds a valid PESEL and ignores an invalid one without context', () => {
    expect(texts(detectPesel, 'Numer 44051401359 oraz 44051401358.')).toEqual(['44051401359']);
  });

  it('keeps an invalid PESEL when the label is next to it', () => {
    const s = run(detectPesel, 'PESEL: 44051401358');
    expect(s).toHaveLength(1);
    expect(s[0]!.confidence).toBeLessThan(0.9);
  });

  it('does not take an international phone number for a PESEL', () => {
    expect(texts(detectPesel, 'tel. +48811618948')).toEqual([]);
  });

  it('does not match a PESEL inside a longer number', () => {
    expect(texts(detectPesel, 'nr 1440514013591')).toEqual([]);
  });

  it('finds NIP in every format', () => {
    const nip = genNip(r);
    for (const style of [0, 1, 2, 3]) {
      expect(texts(detectNip, `NIP ${formatNip(nip, style)}`)).toEqual([formatNip(nip, style)]);
    }
  });

  it('does not treat a KRS number as NIP', () => {
    expect(texts(detectNip, 'KRS 0000123456')).toEqual([]);
    expect(texts(detectKrs, 'KRS 0000123456')).toEqual(['0000123456']);
  });

  it('requires the REGON label for 9 digits', () => {
    const regon = genRegon(r);
    expect(texts(detectRegon, `REGON ${regon}`)).toEqual([regon]);
    expect(texts(detectRegon, `numer ${regon}`)).toEqual([]);
    const long = genRegon(r, true);
    expect(texts(detectRegon, `numer ${long}`)).toEqual([long]);
  });

  it('finds IBAN with and without spaces', () => {
    expect(texts(detectIban, 'konto PL61 1090 1014 0000 0712 1981 2874.')).toEqual([
      'PL61 1090 1014 0000 0712 1981 2874',
    ]);
    expect(texts(detectIban, 'konto 61109010140000071219812874')).toEqual([
      '61109010140000071219812874',
    ]);
    expect(texts(detectIban, 'IBAN DE89 3704 0044 0532 0130 00')).toEqual([
      'DE89 3704 0044 0532 0130 00',
    ]);
  });

  it('finds ID cards and passports', () => {
    expect(texts(detectIdCard, 'dowód osobisty ABA 300000')).toEqual(['ABA 300000']);
    expect(texts(detectIdCard, 'kod ABC123456')).toEqual([]);
    expect(texts(detectPassport, 'paszport nr EA1234567')).toEqual(['EA1234567']);
    expect(texts(detectPassport, 'kod EA1234567')).toEqual([]);
  });

  it('finds card numbers with the Luhn check', () => {
    expect(texts(detectCard, 'karta 4111 1111 1111 1111')).toEqual(['4111 1111 1111 1111']);
    expect(texts(detectCard, 'karta 4111 1111 1111 1112')).toEqual([]);
  });

  it('finds VIN, plates and land registry numbers in context', () => {
    expect(texts(detectVin, 'VIN WVWZZZ1JZXW000001')).toEqual(['WVWZZZ1JZXW000001']);
    expect(texts(detectPlate, 'samochód o nr rej. WA 12345')).toEqual(['WA 12345']);
    expect(texts(detectPlate, 'kod WA 12345')).toEqual([]);
    expect(texts(detectLandRegistry, 'księga wieczysta KR1P/00012345/6')).toEqual([
      'KR1P/00012345/6',
    ]);
  });

  it('handles many generated PESEL numbers in text', () => {
    const list = Array.from({ length: 50 }, () => genPesel(r));
    expect(texts(detectPesel, list.join(', '))).toEqual(list);
  });
});

describe('contact detectors', () => {
  it('finds e-mail addresses', () => {
    expect(texts(detectEmail, 'pisz na jan.kowalski+akta@kancelaria-nowak.com.pl.')).toEqual([
      'jan.kowalski+akta@kancelaria-nowak.com.pl',
    ]);
  });

  it('finds URLs and lowers confidence for public sites', () => {
    const s = run(detectUrl, 'zob. https://isap.sejm.gov.pl/a oraz www.jankowalski.pl.');
    expect(s.map((x) => x.text)).toEqual(['https://isap.sejm.gov.pl/a', 'www.jankowalski.pl']);
    expect(s[0]!.confidence).toBeLessThan(0.5);
  });

  it('finds IPv4 addresses', () => {
    expect(texts(detectIp, 'logowanie z adresu 192.168.10.25.')).toEqual(['192.168.10.25']);
  });

  it('finds phone numbers in common formats', () => {
    expect(
      texts(detectPhone, 'tel. 501 234 567, +48 601-234-567, (22) 123 45 67, 0048 501234567'),
    ).toEqual(['501 234 567', '+48 601-234-567', '(22) 123 45 67', '0048 501234567']);
  });

  it('does not take digits of a PESEL or an account as a phone', () => {
    expect(texts(detectPhone, 'PESEL 44051401359')).toEqual([]);
    expect(texts(detectPhone, 'NIP 526 104 08 28')).toEqual([]);
  });
});

describe('dates and case numbers', () => {
  it('finds birth dates in the standard profile and all dates in the strict one', () => {
    expect(
      run(detectDates, 'ur. 14.05.1944 r., umowa z 3 marca 2021 r.').map((s) => s.type),
    ).toEqual(['BIRTH_DATE']);
    expect(
      run(detectDates, 'ur. 14.05.1944 r., umowa z 3 marca 2021 r.', 'strict').map((s) => s.text),
    ).toEqual(['14.05.1944 r.', '3 marca 2021 r.']);
  });

  it('finds case numbers', () => {
    expect(
      texts(detectCaseNumbers, 'sygn. akt I C 123/20 oraz II AKa 45/23, a także XXV C 1234/19'),
    ).toEqual(['I C 123/20', 'II AKa 45/23', 'XXV C 1234/19']);
    expect(texts(detectCaseNumbers, 'sygn. akt V SA/Wa 123/20')).toEqual(['V SA/Wa 123/20']);
    expect(texts(detectCaseNumbers, 'w dniu 12/20')).toEqual([]);
  });
});
