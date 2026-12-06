// Cases that a DLP checklist document exposed: numbers with wrong checksums inside table cells,
// cards with dashes, foreign data, secrets, health data and names in URLs. All data is made up.
import { beforeAll, describe, expect, it } from 'vitest';
import { detectMac, detectPhone, detectUrl } from '../src/detectors/contact';
import type { Detector } from '../src/detectors/context';
import { detectForeignAddresses, detectForeignPersons } from '../src/detectors/foreign';
import {
  detectCard,
  detectDocuments,
  detectDrivingLicense,
  detectForeignIds,
  detectIban,
  detectIdCard,
  detectNip,
  detectPlate,
  detectRegon,
} from '../src/detectors/identifiers';
import { detectHealth, detectSecrets, detectSpecialCategories } from '../src/detectors/sensitive';
import type { Lexicon } from '../src/lexicon';
import { normalize } from '../src/normalize';
import type { Engine } from '../src/pipeline';
import { tokenize } from '../src/tokenize';
import type { DocumentModel } from '../src/types';
import { emptyLexicon, engine, realLexicon, run, texts } from './helpers';

let e: Engine;
let lex: Lexicon;
beforeAll(async () => {
  e = await engine();
  lex = await realLexicon();
});

/** Runs a detector on a table cell with the previous cells as left context. */
function inCell(det: Detector, text: string, lead: string): string[] {
  const n = normalize(text);
  return det({
    text: n.text,
    tokens: tokenize(n.text),
    lexicon: emptyLexicon,
    profile: 'standard',
    lead,
  }).map((s) => n.text.slice(s.start, s.end));
}

function doc(...paras: string[]): DocumentModel {
  return { name: 'a', segments: paras.map((text, i) => ({ id: `p${i}`, text })), warnings: [] };
}

function out(r: ReturnType<Engine['run']>): string[] {
  return r.documents[0]!.segments.map((s) => s.output);
}

describe('numbers with a wrong checksum', () => {
  it('keeps a labelled REGON with a bad checksum at lower confidence', () => {
    const s = run(detectRegon, 'REGON: 386421908');
    expect(s.map((x) => x.text)).toEqual(['386421908']);
    expect(s[0]!.confidence).toBeLessThan(0.9);
    expect(texts(detectRegon, 'kwota 386421908 zł')).toEqual([]);
  });

  it('finds an account number without the PL prefix in the printed 2+6×4 layout', () => {
    expect(texts(detectIban, '83 1020 4900 0000 8102 3391 0012')).toEqual([
      '83 1020 4900 0000 8102 3391 0012',
    ]);
    expect(texts(detectIban, 'z konta o numerze 11114020040000300201355387')).toEqual([
      '11114020040000300201355387',
    ]);
    expect(texts(detectIban, 'numer 11114020040000300201355387')).toEqual([]);
  });

  it('finds a card with dashes when a CVV or expiry date follows, but not on its own', () => {
    expect(texts(detectCard, '5412-7534-9012-3456, CVV: 842')).toEqual(['5412-7534-9012-3456']);
    expect(texts(detectCard, '5412 7534 9012 3456 exp. 09/28')).toEqual(['5412 7534 9012 3456']);
    expect(texts(detectCard, 'karta 5412-7534-9012-3456')).toEqual([]);
    expect(texts(detectCard, 'karta 4111-1111-1111-1111')).toEqual(['4111-1111-1111-1111']);
  });
});

describe('table cells use the label from the previous cell', () => {
  it('ID card, plate and REGON', () => {
    expect(inCell(detectIdCard, 'GHA 774120', 'Numer dowodu / Paszport')).toEqual(['GHA 774120']);
    expect(texts(detectIdCard, 'GHA 774120')).toEqual([]);
    expect(inCell(detectPlate, 'DW 8492K', 'Tablica rejestracyjna / VIN')).toEqual(['DW 8492K']);
    expect(texts(detectPlate, 'DW 8492K')).toEqual([]);
    expect(inCell(detectRegon, '369182745', 'NIP / REGON')).toEqual(['369182745']);
  });

  it('a KRS label in a header cell does not block a NIP in the next cell', () => {
    expect(inCell(detectNip, 'NIP: 701-098-44-21', 'NIP / REGON / KRS')).toEqual(['701-098-44-21']);
  });

  it('context from earlier cells reaches only matches near the start of the cell', () => {
    const filler = 'x'.repeat(60);
    expect(inCell(detectPlate, `${filler} DW 8492K`, 'Tablica rejestracyjna')).toEqual([]);
  });
});

describe('new identifier types', () => {
  it('driving licence: labelled is replaced, bare layout is only reported', () => {
    const s = run(detectDrivingLicense, 'skan prawa jazdy nr 12948/21/0451');
    expect(s.map((x) => [x.text, x.type])).toEqual([['12948/21/0451', 'DRIVING_LICENSE']]);
    expect(s[0]!.confidence).toBeGreaterThan(0.9);
    expect(run(detectDrivingLicense, 'pismo 12948/21/0451')[0]!.confidence).toBeLessThan(0.5);
  });

  it('sick note (ZUS ZLA) and doctor licence (PWZ)', () => {
    expect(texts(detectDocuments, 'zwolnienie ZUS ZLA nr AZ 9928371 wystawione')).toEqual([
      'AZ 9928371',
    ]);
    expect(texts(detectDocuments, 'lek. med. Ewa Nowak (PWZ: 4829104)')).toEqual(['4829104']);
    expect(texts(detectDocuments, 'numer 4829104')).toEqual([]);
  });

  it('US SSN with validity rules', () => {
    expect(run(detectForeignIds, 'SSN: 123-45-6789')[0]!.confidence).toBeGreaterThan(0.9);
    expect(texts(detectForeignIds, 'SSN: 000-45-6789')).toEqual([]);
    expect(texts(detectForeignIds, 'SSN: 666-45-6789')).toEqual([]);
    expect(texts(detectForeignIds, 'SSN: 123-00-6789')).toEqual([]);
  });

  it('MAC addresses in three notations, not times or IPv6', () => {
    expect(texts(detectMac, 'MAC: 00:1B:44:11:3A:B7')).toEqual(['00:1B:44:11:3A:B7']);
    expect(texts(detectMac, 'karta 00-1b-44-11-3a-b7')).toEqual(['00-1b-44-11-3a-b7']);
    expect(texts(detectMac, 'port 001b.4411.3ab7')).toEqual(['001b.4411.3ab7']);
    expect(texts(detectMac, 'o godzinie 14:35:20')).toEqual([]);
    expect(texts(detectMac, '2001:0db8:85a3:0000:0000:8a2e:0370:7334')).toEqual([]);
  });
});

describe('foreign data', () => {
  it('international phone numbers', () => {
    expect(texts(detectPhone, 'tel. +1 (555) 234-5678')).toEqual(['+1 (555) 234-5678']);
    expect(texts(detectPhone, 'call +44 20 7946 0958')).toEqual(['+44 20 7946 0958']);
    expect(texts(detectPhone, 'tel. +48 512 889 401')).toEqual(['+48 512 889 401']);
  });

  it('English names and street addresses', () => {
    expect(
      texts(detectForeignPersons, 'podwykonawca Johnathan Doe, zamieszkały', 'standard', lex),
    ).toEqual(['Johnathan Doe']);
    expect(texts(detectForeignPersons, 'Emily J. Clarke signed', 'standard', lex)).toEqual([
      'Emily J. Clarke',
    ]);
    // A capitalised word before the name must not swallow it.
    expect(texts(detectForeignPersons, 'Podwykonawca Michael Turner', 'standard', lex)).toEqual([
      'Michael Turner',
    ]);
    // Polish first names are left to the Polish person detector with inflection.
    expect(texts(detectForeignPersons, 'Adam Nowak', 'standard', lex)).toEqual([]);
    expect(
      texts(detectForeignAddresses, 'zamieszkały 742 Evergreen Terrace, Springfield, SSN'),
    ).toEqual(['742 Evergreen Terrace, Springfield']);
    expect(texts(detectForeignAddresses, '10 Downing Street')).toEqual(['10 Downing Street']);
    expect(texts(detectForeignAddresses, 'art. 5 Kodeksu')).toEqual([]);
  });

  it('a name in a URL path becomes a person, the rest of the URL stays', () => {
    const s = run(
      detectUrl,
      'https://internal.example.pl/users/jan-kowalski/profile?id=1',
      'standard',
      lex,
    );
    expect(s.filter((x) => x.type === 'PERSON').map((x) => x.text)).toEqual(['jan-kowalski']);
    expect(
      run(detectUrl, 'https://example.pl/docs/getting-started', 'standard', lex).filter(
        (x) => x.type === 'PERSON',
      ),
    ).toEqual([]);
  });
});

describe('secrets', () => {
  it('labelled passwords, logins and keys', () => {
    expect(
      texts(
        detectSecrets,
        'Login administratora: admin_wroclaw, hasło tymczasowe: TrudneHaslo2026!@#, klucz API: sk_test_51P9x82KlmN0pQrStUvWxYz1234567890.',
      ),
    ).toEqual(
      expect.arrayContaining([
        'admin_wroclaw',
        'TrudneHaslo2026!@#',
        'sk_test_51P9x82KlmN0pQrStUvWxYz1234567890',
      ]),
    );
  });

  it('known key formats without a label', () => {
    expect(texts(detectSecrets, 'export AKIAIOSFODNN7EXAMPLE')).toEqual(['AKIAIOSFODNN7EXAMPLE']);
    expect(texts(detectSecrets, 'token ghp_' + 'a'.repeat(36))).toEqual(['ghp_' + 'a'.repeat(36)]);
  });

  it('card security code', () => {
    expect(texts(detectSecrets, 'CVV: 842')).toEqual(['842']);
  });

  it('ignores placeholders and labels without a value', () => {
    expect(texts(detectSecrets, 'hasło: brak')).toEqual([]);
    expect(texts(detectSecrets, 'hasło: [SEKRET_1]')).toEqual([]);
    expect(texts(detectSecrets, 'użytkownik o loginie k.nowak@example.pl')).toEqual([]);
  });
});

describe('special categories (art. 9 GDPR)', () => {
  it('health: diagnosis, ICD-10, blood group, allergy', () => {
    expect(texts(detectHealth, 'Rozpoznanie: Cukrzyca typu 2 (ICD-10: E11)')).toEqual(
      expect.arrayContaining(['Cukrzyca typu 2', 'E11']),
    );
    expect(texts(detectHealth, 'Grupa krwi: A Rh-, alergia na penicylinę')).toEqual([
      'A Rh-',
      'alergia na penicylinę',
    ]);
    expect(texts(detectHealth, 'choruje na astmę oskrzelową od lat')).toEqual(
      expect.arrayContaining(['astmę oskrzelową']),
    );
    expect(texts(detectHealth, 'Rak Kowalski przyszedł')).toEqual([]);
  });

  it('ICD-10 code keeps its decimal subcode in one span', () => {
    for (const code of ['J45.0', 'J45.01', 'S72.001', 'S72.001A']) {
      expect(texts(detectHealth, `kod ICD-10: ${code}`)).toEqual([code]);
      expect(texts(detectHealth, `Rozpoznanie: ${code}`)).toEqual(expect.arrayContaining([code]));
    }
    // The label is matched without regard to case, like the diagnosis rule.
    expect(texts(detectHealth, 'ROZPOZNANIE: J45.0')).toEqual(expect.arrayContaining(['J45.0']));
    // A diagnosis that starts with a code runs past the decimal point.
    expect(texts(detectHealth, 'Rozpoznanie: J45.0 astma oskrzelowa.')).toEqual(
      expect.arrayContaining(['J45.0 astma oskrzelowa']),
    );
  });

  it('ICD-10 code does not swallow a sentence-ending dot or the next word', () => {
    expect(texts(detectHealth, 'kod ICD-10: J45.')).toEqual(['J45']);
    expect(texts(detectHealth, 'kod ICD-10: J45. Pacjent wypisany.')).toEqual(['J45']);
    expect(texts(detectHealth, 'kod ICD-10: J45.0.')).toEqual(['J45.0']);
    expect(texts(detectHealth, 'kod ICD-10: J45.Kontrola')).toEqual(['J45']);
    // Not a code: lower-case letter, too many digits, U is reserved.
    expect(texts(detectHealth, 'kod ICD-10: j45.0')).toEqual([]);
    expect(texts(detectHealth, 'kod ICD-10: J4500')).toEqual([]);
    expect(texts(detectHealth, 'kod ICD-10: U07.1')).toEqual([]);
  });

  it('engine replaces the whole ICD-10 code, subcode included', () => {
    const r = e.run([
      doc(
        'Rozpoznanie: J45.0',
        'Rozpoznanie: J45.0 astma oskrzelowa.',
        'Rozpoznanie: S72.001, kontrola za tydzień.',
        'kod ICD-10: J45.',
        'kod ICD-10: J45.01 (stan po zaostrzeniu).',
      ),
    ]);
    expect(out(r)).toEqual([
      'Rozpoznanie: [ZDROWIE_1]',
      'Rozpoznanie: [ZDROWIE_2].',
      'Rozpoznanie: [ZDROWIE_3], kontrola za tydzień.',
      'kod ICD-10: [ZDROWIE_4].',
      'kod ICD-10: [ZDROWIE_5] (stan po zaostrzeniu).',
    ]);
  });

  it('party, trade union and religion', () => {
    expect(
      texts(
        detectSpecialCategories,
        'członkostwo w Związku Zawodowym Pracowników IT „Solidarność” oraz poparcie dla partii Nowa Przyszłość.',
      ).sort(),
    ).toEqual(['Nowa Przyszłość', 'Związku Zawodowym Pracowników IT „Solidarność”']);
    expect(texts(detectSpecialCategories, 'związek zawodowy działa w zakładzie')).toEqual([]);
    expect(texts(detectSpecialCategories, 'partii towaru')).toEqual([]);
  });
});

describe('pipeline: entity linking fixes', () => {
  it('inflected double-barrelled surname shares one marker with the nominative', () => {
    const r = e.run([doc('Anna Maria Nowak-Wiśniewska', 'Annie Marii Nowak-Wiśniewskiej')]);
    expect(out(r)).toEqual(['[OSOBA_1]', '[OSOBA_1]']);
  });

  it('a sole trader’s business name is replaced whole, owner included', () => {
    const r = e.run([
      doc(
        'Jan Kowalski prowadzi działalność pod firmą „JK Consulting Jan Kowalski”, NIP: 521-349-88-12.',
      ),
    ]);
    expect(out(r)[0]).toBe('[OSOBA_1] prowadzi działalność pod firmą [FIRMA_1], NIP: [NIP_1].');
  });

  it('a URL slug links to the person named in the text', () => {
    const r = e.run([
      doc(
        'Zleceniobiorcą jest Jan Kowalski.',
        'Profil: https://intranet.example.pl/users/jan-kowalski/profile',
      ),
    ]);
    expect(out(r)).toEqual([
      'Zleceniobiorcą jest [OSOBA_1].',
      'Profil: https://intranet.example.pl/users/[OSOBA_1]/profile',
    ]);
  });

  it('a city tied to a person or a contract is hidden in all its forms', () => {
    const r = e.run([doc('Umowę zawarto we Wrocławiu.', 'Siedziba: Wrocław, ul. Długa 1.')]);
    expect(out(r)[0]).toBe('Umowę zawarto we [MIEJSCOWOSC_1].');
    expect(out(r)[1]).toContain('[MIEJSCOWOSC_1]');
    expect(r.documents[0]!.leaks).toEqual([]);
  });

  it('table rows: every value cell is replaced using the label cell', () => {
    const r = e.run([
      doc(
        'Numer dowodu / Paszport',
        'GHA 774120',
        'Tablica rejestracyjna / VIN',
        'DW 8492K',
        'NIP / REGON / KRS',
        'NIP: 701-098-44-21',
        'REGON: 369182745 / KRS: 0000712345',
      ),
    ]);
    expect(out(r)).toEqual([
      'Numer dowodu / Paszport',
      '[DOWOD_1]',
      'Tablica rejestracyjna / VIN',
      '[REJESTRACJA_1]',
      'NIP / REGON / KRS',
      'NIP: [NIP_1]',
      'REGON: [REGON_1] / KRS: [KRS_1]',
    ]);
  });
});
