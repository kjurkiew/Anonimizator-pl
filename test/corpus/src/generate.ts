/**
 * Synthetic corpus of Polish legal and business documents with gold annotations.
 * All names, numbers and addresses are invented; numbers only satisfy checksums.
 */
import {
  formatIban,
  formatNip,
  genIdCard,
  genKrs,
  genNip,
  genNrb,
  genPesel,
  genPhone,
  genRegon,
  int,
  pick,
  rng,
  type Rand,
} from '@anonimizator/core/testing';
import { CATEGORY_OF, type Category, type EntityType } from '@anonimizator/core';

export interface GoldSpan {
  start: number;
  end: number;
  type: EntityType;
  category: Category;
  text: string;
}

export interface GoldDocument {
  id: string;
  kind: string;
  paragraphs: string[];
  /** Gold spans per paragraph index. */
  gold: Array<GoldSpan & { paragraph: number }>;
}

/** Person with the case forms used in templates. */
interface Person {
  nom: string;
  gen: string;
  dat: string;
  inst: string;
  surnameGen: string;
  surnameNom: string;
}

// [first nom, first gen, first dat, first inst, surname nom, gen, dat, inst]
const MEN: Array<[string, string, string, string, string, string, string, string]> = [
  ['Jan', 'Jana', 'Janowi', 'Janem', 'Kowalski', 'Kowalskiego', 'Kowalskiemu', 'Kowalskim'],
  ['Piotr', 'Piotra', 'Piotrowi', 'Piotrem', 'Nowak', 'Nowaka', 'Nowakowi', 'Nowakiem'],
  [
    'Tomasz',
    'Tomasza',
    'Tomaszowi',
    'Tomaszem',
    'Wiśniewski',
    'Wiśniewskiego',
    'Wiśniewskiemu',
    'Wiśniewskim',
  ],
  ['Paweł', 'Pawła', 'Pawłowi', 'Pawłem', 'Wójcik', 'Wójcika', 'Wójcikowi', 'Wójcikiem'],
  ['Marek', 'Marka', 'Markowi', 'Markiem', 'Kamiński', 'Kamińskiego', 'Kamińskiemu', 'Kamińskim'],
  [
    'Andrzej',
    'Andrzeja',
    'Andrzejowi',
    'Andrzejem',
    'Lewandowski',
    'Lewandowskiego',
    'Lewandowskiemu',
    'Lewandowskim',
  ],
  [
    'Krzysztof',
    'Krzysztofa',
    'Krzysztofowi',
    'Krzysztofem',
    'Zieliński',
    'Zielińskiego',
    'Zielińskiemu',
    'Zielińskim',
  ],
  ['Michał', 'Michała', 'Michałowi', 'Michałem', 'Woźniak', 'Woźniaka', 'Woźniakowi', 'Woźniakiem'],
  [
    'Grzegorz',
    'Grzegorza',
    'Grzegorzowi',
    'Grzegorzem',
    'Dąbrowski',
    'Dąbrowskiego',
    'Dąbrowskiemu',
    'Dąbrowskim',
  ],
  [
    'Wojciech',
    'Wojciecha',
    'Wojciechowi',
    'Wojciechem',
    'Kozłowski',
    'Kozłowskiego',
    'Kozłowskiemu',
    'Kozłowskim',
  ],
  ['Jerzy', 'Jerzego', 'Jerzemu', 'Jerzym', 'Mazur', 'Mazura', 'Mazurowi', 'Mazurem'],
  ['Adam', 'Adama', 'Adamowi', 'Adamem', 'Krawczyk', 'Krawczyka', 'Krawczykowi', 'Krawczykiem'],
  [
    'Łukasz',
    'Łukasza',
    'Łukaszowi',
    'Łukaszem',
    'Kaczmarek',
    'Kaczmarka',
    'Kaczmarkowi',
    'Kaczmarkiem',
  ],
  [
    'Stanisław',
    'Stanisława',
    'Stanisławowi',
    'Stanisławem',
    'Wróbel',
    'Wróbla',
    'Wróblowi',
    'Wróblem',
  ],
  ['Robert', 'Roberta', 'Robertowi', 'Robertem', 'Stępień', 'Stępnia', 'Stępniowi', 'Stępniem'],
  ['Kamil', 'Kamila', 'Kamilowi', 'Kamilem', 'Zaręba', 'Zaręby', 'Zarębie', 'Zarębą'],
  [
    'Zdzisław',
    'Zdzisława',
    'Zdzisławowi',
    'Zdzisławem',
    'Brzęczyszczykiewicz',
    'Brzęczyszczykiewicza',
    'Brzęczyszczykiewiczowi',
    'Brzęczyszczykiewiczem',
  ],
  [
    'Bartosz',
    'Bartosza',
    'Bartoszowi',
    'Bartoszem',
    'Konieczny',
    'Koniecznego',
    'Koniecznemu',
    'Koniecznym',
  ],
];
const WOMEN: Array<[string, string, string, string, string, string, string, string]> = [
  ['Anna', 'Anny', 'Annie', 'Anną', 'Kowalska', 'Kowalskiej', 'Kowalskiej', 'Kowalską'],
  ['Maria', 'Marii', 'Marii', 'Marią', 'Nowak', 'Nowak', 'Nowak', 'Nowak'],
  [
    'Katarzyna',
    'Katarzyny',
    'Katarzynie',
    'Katarzyną',
    'Wiśniewska',
    'Wiśniewskiej',
    'Wiśniewskiej',
    'Wiśniewską',
  ],
  [
    'Małgorzata',
    'Małgorzaty',
    'Małgorzacie',
    'Małgorzatą',
    'Lewandowska',
    'Lewandowskiej',
    'Lewandowskiej',
    'Lewandowską',
  ],
  ['Agnieszka', 'Agnieszki', 'Agnieszce', 'Agnieszką', 'Wójcik', 'Wójcik', 'Wójcik', 'Wójcik'],
  [
    'Barbara',
    'Barbary',
    'Barbarze',
    'Barbarą',
    'Zielińska',
    'Zielińskiej',
    'Zielińskiej',
    'Zielińską',
  ],
  ['Ewa', 'Ewy', 'Ewie', 'Ewą', 'Szymańska', 'Szymańskiej', 'Szymańskiej', 'Szymańską'],
  ['Joanna', 'Joanny', 'Joannie', 'Joanną', 'Dąbrowska', 'Dąbrowskiej', 'Dąbrowskiej', 'Dąbrowską'],
  ['Magdalena', 'Magdaleny', 'Magdalenie', 'Magdaleną', 'Pawlak', 'Pawlak', 'Pawlak', 'Pawlak'],
  ['Olga', 'Olgi', 'Oldze', 'Olgą', 'Jankowska', 'Jankowskiej', 'Jankowskiej', 'Jankowską'],
  ['Beata', 'Beaty', 'Beacie', 'Beatą', 'Konieczna', 'Koniecznej', 'Koniecznej', 'Konieczną'],
  ['Elżbieta', 'Elżbiety', 'Elżbiecie', 'Elżbietą', 'Nowicka', 'Nowickiej', 'Nowickiej', 'Nowicką'],
];

function person(r: Rand): Person {
  const p = r() < 0.55 ? pick(r, MEN) : pick(r, WOMEN);
  return {
    nom: `${p[0]} ${p[4]}`,
    gen: `${p[1]} ${p[5]}`,
    dat: `${p[2]} ${p[6]}`,
    inst: `${p[3]} ${p[7]}`,
    surnameNom: p[4],
    surnameGen: p[5],
  };
}

const STREETS = [
  'Długa',
  'Polna',
  'Leśna',
  'Kwiatowa',
  'Mickiewicza',
  'Słowackiego',
  'Kościuszki',
  'Jana Pawła II',
  '3 Maja',
  'Ogrodowa',
  'Lipowa',
  'Sienkiewicza',
];
const CITIES: Array<[string, string]> = [
  ['00-950', 'Warszawa'],
  ['31-042', 'Kraków'],
  ['80-001', 'Gdańsk'],
  ['50-020', 'Wrocław'],
  ['60-101', 'Poznań'],
  ['90-001', 'Łódź'],
  ['20-001', 'Lublin'],
  ['70-001', 'Szczecin'],
];
const COMPANY_NAMES = [
  'Alfa Beta',
  'Omega Trans',
  'Bud-Mar',
  'Zielony Dom',
  'Kancelaria Lex',
  'Polmex Serwis',
  'Nova Logistyka',
  'Agro-Pol',
  'Delta Systemy',
  'Sigma Media',
];
const LEGAL_FORMS = [
  'sp. z o.o.',
  'S.A.',
  'sp.k.',
  'sp. j.',
  'spółka z ograniczoną odpowiedzialnością',
];

class Builder {
  paragraphs: string[] = [];
  gold: GoldDocument['gold'] = [];
  private cur = '';

  t(s: string): this {
    this.cur += s;
    return this;
  }

  p(type: EntityType, value: string): this {
    const start = this.cur.length;
    this.cur += value;
    this.gold.push({
      start,
      end: start + value.length,
      type,
      category: CATEGORY_OF[type],
      text: value,
      paragraph: this.paragraphs.length,
    });
    return this;
  }

  /** Ends the paragraph. */
  n(): this {
    this.paragraphs.push(this.cur);
    this.cur = '';
    return this;
  }
}

function address(r: Rand): string {
  const [code, city] = pick(r, CITIES);
  const no = `${int(r, 1, 120)}${r() < 0.3 ? '/' + int(r, 1, 40) : ''}`;
  return `ul. ${pick(r, STREETS)} ${no}, ${code} ${city}`;
}

function company(r: Rand): { full: string; bare: string } {
  const bare = pick(r, COMPANY_NAMES);
  return { full: `${bare} ${pick(r, LEGAL_FORMS)}`, bare };
}

function email(p: Person, r: Rand): string {
  const ascii = (s: string) =>
    s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l');
  const [f, s] = p.nom.split(' ');
  return `${ascii(f!)}.${ascii(s!)}${int(r, 1, 99)}@${pick(r, ['example.com', 'poczta.example.pl', 'kancelaria.example.org'])}`;
}

function caseNo(r: Rand): string {
  return `${pick(r, ['I', 'II', 'III', 'IV', 'XV'])} ${pick(r, ['C', 'Nc', 'Ca', 'K', 'GC'])} ${int(r, 1, 2999)}/${int(r, 18, 25)}`;
}

function pozew(r: Rand, id: string): GoldDocument {
  const b = new Builder();
  const powod = person(r);
  const pelnomocnik = person(r);
  const firma = company(r);
  const swiadek = person(r);
  b.t('Sąd Rejonowy dla Warszawy-Śródmieścia w Warszawie, I Wydział Cywilny').n();
  b.t('Powód: ')
    .p('PERSON', powod.nom)
    .t(', PESEL ')
    .p('PESEL', genPesel(r))
    .t(', zam. ')
    .p('ADDRESS', address(r))
    .n();
  b.t('Pozwany: ')
    .p('COMPANY', firma.full)
    .t(', NIP ')
    .p('NIP', formatNip(genNip(r), int(r, 0, 3)))
    .t(', KRS ')
    .p('KRS', genKrs(r))
    .n();
  b.t('Pełnomocnik powoda: adw. ')
    .p('PERSON', pelnomocnik.nom)
    .t(', tel. ')
    .p('PHONE', genPhone(r, int(r, 0, 3)))
    .t(', e-mail ')
    .p('EMAIL', email(pelnomocnik, r))
    .n();
  b.t('Pozew o zapłatę. Wartość przedmiotu sporu: 12 500 zł.').n();
  b.t('Wnoszę o zasądzenie od ')
    .p('COMPANY', firma.bare)
    .t(' na rzecz ')
    .p('PERSON', powod.gen)
    .t(' kwoty 12 500 zł wraz z odsetkami ustawowymi za opóźnienie.')
    .n();
  b.t('Powód zawarł z pozwaną umowę, a należność miała zostać przelana na rachunek ')
    .p('IBAN', formatIban(genNrb(r), r() < 0.5, true))
    .t('. Pozwana nie zapłaciła.')
    .n();
  b.t('Na dowód wnoszę o przesłuchanie świadka ')
    .p('PERSON', swiadek.gen)
    .t(', zam. ')
    .p('ADDRESS', address(r))
    .t('.')
    .n();
  b.t('Pismo przygotował ')
    .p('PERSON', pelnomocnik.nom)
    .t('. Odpis doręczono ')
    .p('PERSON', powod.dat)
    .t('.')
    .n();
  return { id, kind: 'pozew', ...b };
}

function umowa(r: Rand, id: string): GoldDocument {
  const b = new Builder();
  const a = person(r);
  const c = company(r);
  const rep = person(r);
  b.t('Umowa najmu lokalu mieszkalnego').n();
  b.t('Zawarta pomiędzy ')
    .p('PERSON', a.inst)
    .t(', legitymującym się dowodem osobistym ')
    .p('ID_CARD', genIdCard(r))
    .t(', PESEL ')
    .p('PESEL', genPesel(r))
    .t(', zwanym dalej Wynajmującym,')
    .n();
  b.t('a ')
    .p('COMPANY', c.full)
    .t(' z siedzibą przy ')
    .p('ADDRESS', address(r))
    .t(', REGON ')
    .p('REGON', genRegon(r))
    .t(', reprezentowaną przez ')
    .p('PERSON', rep.gen)
    .t(', zwaną dalej Najemcą.')
    .n();
  b.t('§ 1. Wynajmujący oddaje Najemcy w najem lokal położony przy ')
    .p('ADDRESS', address(r))
    .t('.')
    .n();
  b.t('§ 2. Czynsz płatny jest na rachunek ')
    .p('IBAN', formatIban(genNrb(r), true, r() < 0.7))
    .t(' do 10. dnia miesiąca.')
    .n();
  b.t('§ 3. Korespondencję należy kierować na adres ')
    .p('EMAIL', email(a, r))
    .t(' albo telefonicznie pod numer ')
    .p('PHONE', genPhone(r, int(r, 0, 3)))
    .t('.')
    .n();
  b.t('§ 4. ')
    .p('COMPANY', c.bare)
    .t(' zobowiązuje się do zwrotu lokalu w stanie niepogorszonym.')
    .n();
  b.t('Podpisy: ').p('PERSON', a.nom).t(', ').p('PERSON', rep.nom).n();
  return { id, kind: 'umowa', ...b };
}

function protokol(r: Rand, id: string): GoldDocument {
  const b = new Builder();
  const sedzia = person(r);
  const swiadek = person(r);
  const oskarzony = person(r);
  b.t('Protokół rozprawy, sygn. akt ').t(caseNo(r)).n();
  b.t('Przewodniczący: SSR ')
    .p('PERSON', sedzia.nom)
    .t('. Protokolant: st. sekr. sąd. ')
    .p('PERSON', person(r).nom)
    .t('.')
    .n();
  b.t('Oskarżony ')
    .p('PERSON', oskarzony.nom)
    .t(', ur. ')
    .p('BIRTH_DATE', `${int(r, 10, 28)}.0${int(r, 1, 9)}.19${int(r, 50, 99)} r.`)
    .t(', stawił się osobiście.')
    .n();
  b.t('Świadek ')
    .p('PERSON', swiadek.nom)
    .t(' zeznał, że widział ')
    .p('PERSON', oskarzony.gen)
    .t(' w pobliżu sklepu przy ')
    .p('ADDRESS', address(r))
    .t('.')
    .n();
  b.t('Świadek podał, że samochód o nr rej. ')
    .p('PLATE', `W${pick(r, ['A', 'X', 'Z'])} ${int(r, 10000, 99999)}`)
    .t(' stał na parkingu.')
    .n();
  b.t('Pan ')
    .p('PERSON', swiadek.surnameNom)
    .t(' kontaktował się z policją z numeru ')
    .p('PHONE', genPhone(r, int(r, 0, 3)))
    .t('.')
    .n();
  b.t('Sąd postanowił odroczyć rozprawę. Zawiadomienie wysłać ')
    .p('PERSON', oskarzony.dat)
    .t('.')
    .n();
  return { id, kind: 'protokol', ...b };
}

function wyrok(r: Rand, id: string): GoldDocument {
  const b = new Builder();
  const powod = person(r);
  const pozwany = person(r);
  const firma = company(r);
  b.t('WYROK W IMIENIU RZECZYPOSPOLITEJ POLSKIEJ').n();
  b.t('Sąd Okręgowy w Krakowie, II Wydział Cywilny, w składzie: Przewodniczący SSO ')
    .p('PERSON', person(r).nom)
    .n();
  b.t('po rozpoznaniu sprawy z powództwa ')
    .p('PERSON', powod.gen)
    .t(' przeciwko ')
    .p('PERSON', pozwany.dat)
    .t(' oraz ')
    .p('COMPANY', firma.full)
    .t(' o zapłatę')
    .n();
  b.t('I. zasądza od pozwanego ')
    .p('PERSON', pozwany.gen)
    .t(' na rzecz powoda kwotę 8 000 zł;')
    .n();
  b.t('II. oddala powództwo wobec ').p('COMPANY', firma.bare).t(';').n();
  b.t('Uzasadnienie. Powód ')
    .p('PERSON', powod.surnameNom)
    .t(' wskazał, że pozwany zamieszkuje przy ')
    .p('ADDRESS', address(r))
    .t(' i jest osiągalny pod adresem ')
    .p('EMAIL', email(pozwany, r))
    .t('.')
    .n();
  b.t('Sąd ustalił, że ')
    .p('PERSON', pozwany.surnameNom)
    .t(' przelał część kwoty z rachunku ')
    .p('IBAN', formatIban(genNrb(r), r() < 0.5, true))
    .t('.')
    .n();
  return { id, kind: 'wyrok', ...b };
}

// Surnames outside the sample dictionary, to measure what rules alone can do.
const RARE: Array<[string, string, string]> = [
  ['Ireneusz', 'Pstrągowski', 'Pstrągowskiego'],
  ['Halina', 'Wąsowicz-Krzyżanowska', 'Wąsowicz-Krzyżanowskiej'],
  ['Teodor', 'Gąsiorek', 'Gąsiorka'],
  ['Lucyna', 'Mrugała', 'Mrugały'],
  ['Feliks', 'Szczygielski', 'Szczygielskiego'],
  ['Genowefa', 'Pigwa', 'Pigwy'],
  ['Olgierd', 'Trzaskoma', 'Trzaskomy'],
  ['Wiesława', 'Żmigrodzka', 'Żmigrodzkiej'],
];

function notatka(r: Rand, id: string): GoldDocument {
  const b = new Builder();
  const [f, s, sg] = pick(r, RARE);
  const known = person(r);
  const firma = company(r);
  b.t('Notatka służbowa z dnia 12.03.2024 r.').n();
  b.t('W spotkaniu udział wzięli ')
    .p('PERSON', `${f} ${s}`)
    .t(' oraz ')
    .p('PERSON', known.nom)
    .t('.')
    .n();
  b.t('Ustalono, że ')
    .p('PERSON', s)
    .t(' przekaże dokumenty do ')
    .p('COMPANY', firma.full)
    .t(' do końca miesiąca.')
    .n();
  b.t('Kopię notatki otrzymuje pani ')
    .p('PERSON', sg.endsWith('ej') ? s : sg)
    .t(' i dział kadr.')
    .n();
  b.t('Rozmowa z ')
    .p('PERSON', known.inst)
    .t(' dotyczyła faktury nr FV/12/2024 na kwotę 3 200 zł.')
    .n();
  b.t('Kontakt: ')
    .p('EMAIL', email(known, r))
    .t(', ')
    .p('PHONE', genPhone(r, int(r, 0, 3)))
    .t(', NIP firmy ')
    .p('NIP', formatNip(genNip(r), int(r, 0, 3)))
    .t('.')
    .n();
  b.t('Dokumenty należy wysłać na adres ').p('ADDRESS', address(r)).t('.').n();
  return { id, kind: 'notatka', ...b };
}

const EN_PEOPLE = ['Johnathan Doe', 'Emily Clarke', 'Michael Turner', 'Sarah Bennett'];
const ILLNESSES = ['cukrzyca typu 2', 'astma oskrzelowa', 'nadciśnienie tętnicze', 'padaczka'];
const ICD10_CODES = ['J45.0', 'E11.9', 'I10', 'G40.3', 'S72.001', 'J45.01'];

/** Incident report: a table (label cell, value cell) and the data types added after a DLP test. */
function incydent(r: Rand, id: string): GoldDocument {
  const b = new Builder();
  const p = person(r);
  const hex = () => int(r, 16, 255).toString(16).toUpperCase();
  const mac = Array.from({ length: 6 }, hex).join(':');
  b.t('Raport z incydentu bezpieczeństwa').n();
  // Table rows come out of DOCX as one paragraph per cell: the label sits in the cell before.
  b.t('Tablica rejestracyjna').n();
  b.p(
    'PLATE',
    `${pick(r, ['DW', 'WA', 'KR', 'PO'])} ${int(r, 1000, 9999)}${pick(r, ['K', 'C', 'X'])}`,
  ).n();
  b.t('Numer dowodu').n();
  b.p('ID_CARD', genIdCard(r)).n();
  b.t('Adres MAC').n();
  b.p('MAC', mac).n();
  b.t('Zgłaszający ')
    .p('PERSON', p.nom)
    .t(' przesłał skan prawa jazdy nr ')
    .p('DRIVING_LICENSE', `${int(r, 10000, 99999)}/${int(r, 10, 25)}/${int(r, 1000, 9999)}`)
    .t('.')
    .n();
  b.t('Pracownik przebywał na zwolnieniu ZUS ZLA nr ')
    .p('DOCUMENT', `${pick(r, ['AZ', 'BX', 'KD'])} ${int(r, 1000000, 9999999)}`)
    .t(' (PWZ: ')
    .p('DOCUMENT', String(int(r, 1000000, 9999999)))
    .t('), rozpoznanie: ')
    .p('HEALTH', pick(r, ILLNESSES))
    .t('.')
    .n();
  b.t('Podwykonawca ')
    .p('PERSON', pick(r, EN_PEOPLE))
    .t(', SSN: ')
    .p('FOREIGN_ID', `${int(r, 100, 665)}-${int(r, 10, 99)}-${int(r, 1000, 9999)}`)
    .t(', tel. ')
    .p('PHONE', `+1 (${int(r, 200, 999)}) ${int(r, 200, 999)}-${int(r, 1000, 9999)}`)
    .t(', adres ')
    .p(
      'ADDRESS',
      `${int(r, 1, 999)} ${pick(r, ['Evergreen Terrace', 'Oak Street', 'Maple Avenue'])}`,
    )
    .t('.')
    .n();
  b.t('Hasło tymczasowe: ')
    .p('SECRET', `Haslo${int(r, 1000, 9999)}!x`)
    .t(', członek ')
    .p('SENSITIVE', 'NSZZ „Solidarność”')
    .t('.')
    .n();
  b.t('Wyciąg z konta o numerze ')
    .p('IBAN', formatIban(genNrb(r), false, true))
    .t('.')
    .n();
  // ICD-10 code with and without a decimal subcode; the sentence-ending dot is not part of it.
  b.t(pick(r, ['Rozpoznanie: ', 'Karta wypisowa, kod ICD-10: ']))
    .p('HEALTH', pick(r, ICD10_CODES))
    .t('.')
    .n();
  return { id, kind: 'incydent', ...b };
}

const KINDS = [pozew, umowa, protokol, wyrok, notatka, incydent];

export function generateCorpus(count = 120, seed = 2026): GoldDocument[] {
  const r = rng(seed);
  return Array.from({ length: count }, (_, i) =>
    KINDS[i % KINDS.length]!(r, `doc-${String(i + 1).padStart(3, '0')}`),
  );
}

// ---------------------------------------------------------------------------------------------
// Documents of construction and energy projects, evaluated with the AI chat preset.
// Parcels, references, amounts and coordinates are invented. Some numbers in the text are
// distractors that must stay: "art. 12/3", "§ 3 ust. 1/2", a 1/2 share, percentages, power.

const VILLAGES: Array<[string, string]> = [
  ['Nowa Wieś', 'Nowej Wsi'],
  ['Stara Wieś', 'Starej Wsi'],
  ['Zalesie', 'Zalesia'],
  ['Kamionka', 'Kamionki'],
  ['Dąbrówka', 'Dąbrówki'],
];
// Municipalities outside the sample dictionary: found only through the "gmina" trigger.
const MUNICIPALITIES = ['Kobylnica', 'Borowo', 'Lipnica', 'Wierzbno', 'Zielonka'];
const COUNTIES = ['płoński', 'sierpecki', 'żuromiński', 'mławski'];
const OFFICES = ['RI', 'OŚ', 'GKN', 'WOŚ-II', 'RGO', 'IGK'];
const JRWA_CLASSES = ['6733', '6220', '6621', '7021', '6730'];

function grp(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

const ONES = ['', 'jeden', 'dwa', 'trzy', 'cztery', 'pięć', 'sześć', 'siedem', 'osiem', 'dziewięć'];
const TEENS = [
  'dziesięć',
  'jedenaście',
  'dwanaście',
  'trzynaście',
  'czternaście',
  'piętnaście',
  'szesnaście',
  'siedemnaście',
  'osiemnaście',
  'dziewiętnaście',
];
const TENS = [
  '',
  '',
  'dwadzieścia',
  'trzydzieści',
  'czterdzieści',
  'pięćdziesiąt',
  'sześćdziesiąt',
  'siedemdziesiąt',
  'osiemdziesiąt',
  'dziewięćdziesiąt',
];
const HUNDREDS = [
  '',
  'sto',
  'dwieście',
  'trzysta',
  'czterysta',
  'pięćset',
  'sześćset',
  'siedemset',
  'osiemset',
  'dziewięćset',
];

function below1000(n: number): string[] {
  const out = [HUNDREDS[Math.floor(n / 100)]!];
  const rest = n % 100;
  if (rest >= 10 && rest < 20) out.push(TEENS[rest - 10]!);
  else out.push(TENS[Math.floor(rest / 10)]!, ONES[rest % 10]!);
  return out.filter(Boolean);
}

function scaleWord(n: number, forms: [string, string, string]): string {
  if (n === 1) return forms[0];
  const t = n % 100;
  const u = n % 10;
  return u >= 2 && u <= 4 && (t < 12 || t > 14) ? forms[1] : forms[2];
}

/** Polish words for a whole number below a billion: 150000 → "sto pięćdziesiąt tysięcy". */
export function numberWords(n: number): string {
  const parts: string[] = [];
  const millions = Math.floor(n / 1e6);
  const thousands = Math.floor((n % 1e6) / 1e3);
  const rest = n % 1e3;
  if (millions)
    parts.push(
      ...(millions === 1 ? [] : below1000(millions)),
      scaleWord(millions, ['milion', 'miliony', 'milionów']),
    );
  if (thousands)
    parts.push(
      ...(thousands === 1 ? [] : below1000(thousands)),
      scaleWord(thousands, ['tysiąc', 'tysiące', 'tysięcy']),
    );
  parts.push(...below1000(rest));
  return parts.join(' ');
}

/** An amount in one of the common formats. */
function money(r: Rand, min = 10, max = 2000): { text: string; value: number } {
  const value = int(r, min, max) * 500;
  const k = value % 1000 === 0;
  const formats = [
    `${grp(value)},00 zł`,
    `${grp(value)} zł`,
    `${grp(value).replace(/ /g, '.')},00 PLN`,
    ...(k ? [`${value / 1000} tys. zł`] : []),
    `EUR ${grp(value)}`,
    `${grp(value)} euro`,
  ];
  return { text: pick(r, formats), value };
}

function parcel(r: Rand): string {
  return r() < 0.75 ? `${int(r, 1, 999)}/${int(r, 1, 40)}` : String(int(r, 100, 999));
}

function jrwa(r: Rand): string {
  const tail = r() < 0.4 ? `.${pick(r, ['AB', 'JK', 'MN', 'KW'])}` : '';
  return `${pick(r, OFFICES)}.${pick(r, JRWA_CLASSES)}.${int(r, 1, 99)}.${int(r, 2023, 2026)}${tail}`;
}

function contractNo(r: Rand): string {
  const y = int(r, 2023, 2026);
  return pick(r, [
    `UD/${int(r, 1, 99)}/${y}`,
    `${int(r, 1, 99)}/${y}/BG`,
    `DS-${int(r, 1, 999)}/${y}`,
  ]);
}

function coordinates(r: Rand): string {
  const two = (n: number) => String(n).padStart(2, '0');
  switch (int(r, 0, 2)) {
    case 0:
      return `${(49.5 + r() * 4.5).toFixed(6)}, ${(14.5 + r() * 9).toFixed(6)}`;
    case 1:
      return `N ${int(r, 49, 54)}°${two(int(r, 0, 59))}'${two(int(r, 0, 59))}" E ${int(r, 15, 23)}°${two(int(r, 0, 59))}'${two(int(r, 0, 59))}"`;
    default:
      return `X = ${int(r, 5450000, 6070000)},${int(r, 10, 99)} Y = ${int(r, 5500000, 7600000)},${int(r, 10, 99)}`;
  }
}

function farmerId(r: Rand): string {
  return '0' + String(int(r, 10000000, 99999999));
}

function precinct(b: Builder, r: Rand): void {
  const [nom, gen] = pick(r, VILLAGES);
  if (r() < 0.3) b.t('obręb ewidencyjny ').p('PRECINCT', `00${int(r, 10, 99)}`);
  else if (r() < 0.5) b.t('obręb ').p('PRECINCT', nom);
  else b.t('w obrębie ').p('PRECINCT', gen);
}

function dzierzawa(r: Rand, id: string): GoldDocument {
  const b = new Builder();
  const owner = person(r);
  const firm = company(r);
  const rent = money(r, 20, 120);
  const parcels = [parcel(r), parcel(r), parcel(r)];
  b.t('Umowa dzierżawy gruntu nr ')
    .p('REFERENCE', contractNo(r))
    .t(' zawarta w dniu ')
    .p('DATE', '12.03.2025 r.')
    .n();
  b.t('Wydzierżawiający: ')
    .p('PERSON', owner.nom)
    .t(', PESEL ')
    .p('PESEL', genPesel(r))
    .t(', zam. ')
    .p('ADDRESS', address(r))
    .t(', numer identyfikacyjny producenta ')
    .p('FARMER_ID', farmerId(r))
    .t('.')
    .n();
  b.t('Dzierżawca: ')
    .p('COMPANY', firm.full)
    .t(', NIP ')
    .p('NIP', formatNip(genNip(r), int(r, 0, 3)))
    .t('.')
    .n();
  b.t('§ 1. Przedmiotem dzierżawy są działki ewidencyjne nr ')
    .p('PARCEL', parcels[0]!)
    .t(', ')
    .p('PARCEL', parcels[1]!)
    .t(' i ')
    .p('PARCEL', parcels[2]!)
    .t(', położone: ');
  precinct(b, r);
  b.t(', gmina ')
    .p('CITY', pick(r, MUNICIPALITIES))
    .t(', powiat ')
    .p('CITY', pick(r, COUNTIES))
    .t('. Grunt jest przeznaczony pod biogazownię rolniczą o mocy 0,499 MWe.')
    .n();
  b.t('§ 2. Czynsz dzierżawny wynosi ')
    .p('AMOUNT', `${grp(rent.value)},00 zł`)
    .t(' (słownie: ');
  b.p('AMOUNT', `${numberWords(rent.value)} złotych 00/100`)
    .t(') rocznie. Kara umowna wynosi 10% czynszu, zgodnie z art. 12/3 regulaminu.')
    .n();
  b.t(
    'Udział Wydzierżawiającego w nieruchomości wynosi 1/2, a § 3 ust. 1/2 stosuje się odpowiednio.',
  ).n();
  b.t('Współrzędne środka działki: ').p('COORDINATES', coordinates(r)).t('.').n();
  b.t('Wydzierżawiający oświadcza, że działka nr ')
    .p('PARCEL', parcels[0]!)
    .t(' nie jest obciążona prawami osób trzecich.')
    .n();
  return { id, kind: 'dzierzawa', ...b };
}

function dostawaSubstratu(r: Rand, id: string): GoldDocument {
  const b = new Builder();
  const farmer = person(r);
  const firm = company(r);
  const rate = int(r, 80, 600);
  const total = money(r, 100, 1000);
  b.t('Umowa dostawy substratu nr ').p('REFERENCE', contractNo(r)).n();
  b.t('Dostawca: ')
    .p('PERSON', farmer.nom)
    .t(', zam. ')
    .p('ADDRESS', address(r))
    .t(', nr producenta ')
    .p('FARMER_ID', farmerId(r))
    .t(', rachunek ')
    .p('IBAN', formatIban(genNrb(r), r() < 0.5, true))
    .t('.')
    .n();
  b.t('Odbiorca: ').p('COMPANY', firm.full).t('.').n();
  const a = int(r, 100, 899);
  b.t('Dostawca dostarczy 12 000 t/rok kiszonki z kukurydzy z działek nr ')
    .p('PARCEL', `${a}/1`)
    .t('–')
    .p('PARCEL', `${a}/${int(r, 3, 9)}`)
    .t(', ');
  precinct(b, r);
  b.t(', gmina ').p('CITY', pick(r, MUNICIPALITIES)).t('.').n();
  b.t('Cena wynosi ')
    .p('AMOUNT', `${rate} zł/t`)
    .t(' netto. Łączne wynagrodzenie w roku nie przekroczy ')
    .p('AMOUNT', total.text)
    .t('.')
    .n();
  b.t(
    'Za niedostarczenie substratu Dostawca zapłaci karę 5% wartości dostawy (poz. 12/3 harmonogramu).',
  ).n();
  b.t('Kontakt w sprawie dostaw: tel. ')
    .p('PHONE', genPhone(r, int(r, 0, 3)))
    .t('.')
    .n();
  return { id, kind: 'dostawa-substratu', ...b };
}

function warunkiPrzylaczenia(r: Rand, id: string): GoldDocument {
  const b = new Builder();
  const contact = person(r);
  const firm = company(r);
  const fee = money(r, 4, 40);
  const y = int(r, 2024, 2026);
  b.t('Wniosek o określenie warunków przyłączenia do sieci elektroenergetycznej').n();
  b.t('Nr wniosku: ')
    .p('REFERENCE', `WP/${int(r, 100000, 999999)}/${y}`)
    .n();
  b.t('Wnioskodawca: ')
    .p('COMPANY', firm.full)
    .t(', NIP ')
    .p('NIP', formatNip(genNip(r), int(r, 0, 3)))
    .t(', adres: ')
    .p('ADDRESS', address(r))
    .n();
  b.t('Osoba do kontaktu: ')
    .p('PERSON', contact.nom)
    .t(', tel. ')
    .p('PHONE', genPhone(r, int(r, 0, 3)))
    .t(', e-mail ')
    .p('EMAIL', email(contact, r))
    .n();
  const teryt = `${int(r, 100000, 329999)}_${int(r, 1, 5)}.00${int(r, 10, 99)}.${parcel(r)}`;
  b.t('Lokalizacja obiektu: dz. ewid. nr ')
    .p('PARCEL', parcel(r))
    .t(', identyfikator działki ')
    .p('PARCEL', teryt)
    .t(', ');
  precinct(b, r);
  b.t('.').n();
  b.t('Współrzędne punktu przyłączenia: ').p('COORDINATES', coordinates(r)).t('.').n();
  b.t('Moc przyłączeniowa: 0,499 MW. Planowana produkcja: 4 000 MWh/rok.').n();
  b.t('Opłata za wniosek: ').p('AMOUNT', fee.text).t('.').n();
  b.t('Dotyczy pisma znak ')
    .p('REFERENCE', jrwa(r))
    .t(' z dnia ')
    .p('DATE', '2.02.2025 r.')
    .t('.')
    .n();
  return { id, kind: 'warunki-przylaczenia', ...b };
}

function decyzjaSrodowiskowa(r: Rand, id: string): GoldDocument {
  const b = new Builder();
  const party = person(r);
  const firm = company(r);
  const first = parcel(r);
  b.t('Wójt Gminy ').p('CITY', pick(r, MUNICIPALITIES)).n();
  b.t('Znak: ').p('REFERENCE', jrwa(r)).n();
  b.t('DECYZJA nr ')
    .p('REFERENCE', `${int(r, 1, 60)}/${int(r, 2023, 2026)}`)
    .t(' o środowiskowych uwarunkowaniach')
    .n();
  b.t(
    'Na podstawie art. 71 ust. 2 pkt 2 ustawy o udostępnianiu informacji o środowisku, po rozpatrzeniu wniosku ',
  )
    .p('COMPANY', firm.full)
    .t(' orzekam:')
    .n();
  b.t(
    'określić środowiskowe uwarunkowania dla budowy biogazowni rolniczej o mocy do 0,999 MWe na działkach nr ',
  )
    .p('PARCEL', first)
    .t(', ')
    .p('PARCEL', parcel(r))
    .t(', ');
  precinct(b, r);
  b.t('.').n();
  b.t('Teren inwestycji leży w punkcie o współrzędnych ')
    .p('COORDINATES', coordinates(r))
    .t(', zgodnie z § 3 ust. 1/2 rozporządzenia.')
    .n();
  b.t('Strona postępowania: ')
    .p('PERSON', party.nom)
    .t(', właściciel działki nr ')
    .p('PARCEL', first)
    .t('.')
    .n();
  return { id, kind: 'decyzja-srodowiskowa', ...b };
}

function ofertaTajemnica(r: Rand, id: string): GoldDocument {
  const b = new Builder();
  const signer = person(r);
  const buyer = company(r);
  let seller = company(r);
  while (seller.bare === buyer.bare) seller = company(r);
  const net = int(r, 200, 4000) * 1000;
  const gross = Math.round(net * 1.23);
  b.t('OFERTA').n();
  b.t(
    'Informacje zawarte w załącznikach nr 3–5 stanowią tajemnicę przedsiębiorstwa i nie mogą być udostępniane.',
  ).n();
  b.t('Zamawiający: ')
    .p('COMPANY', buyer.full)
    .t('. Wykonawca: ')
    .p('COMPANY', seller.full)
    .t(', NIP ')
    .p('NIP', formatNip(genNip(r), int(r, 0, 3)))
    .t('.')
    .n();
  b.t('Dotyczy postępowania znak ')
    .p('REFERENCE', `ZP.271.${int(r, 1, 40)}.${int(r, 2024, 2026)}`)
    .t('.')
    .n();
  b.t('Cena ofertowa: ')
    .p('AMOUNT', `${grp(net)},00 zł netto`)
    .t(', tj. ')
    .p('AMOUNT', `${grp(gross)},00 zł brutto`)
    .t(' (słownie: ')
    .p('AMOUNT', `${numberWords(gross)} złotych 00/100`)
    .t(').')
    .n();
  b.t('Termin realizacji: 14 miesięcy. Kary umowne: 0,2% wynagrodzenia za każdy dzień zwłoki.').n();
  b.t('Osoba upoważniona: ')
    .p('PERSON', signer.nom)
    .t(', tel. ')
    .p('PHONE', genPhone(r, int(r, 0, 3)))
    .t('.')
    .n();
  return { id, kind: 'oferta-tajemnica', ...b };
}

const PROJECT_KINDS = [
  dzierzawa,
  dostawaSubstratu,
  warunkiPrzylaczenia,
  decyzjaSrodowiskowa,
  ofertaTajemnica,
];

/** Construction and energy project documents, evaluated with the AI chat preset. */
export function generateProjectCorpus(count = 60, seed = 2027): GoldDocument[] {
  const r = rng(seed);
  return Array.from({ length: count }, (_, i) =>
    PROJECT_KINDS[i % PROJECT_KINDS.length]!(r, `proj-${String(i + 1).padStart(3, '0')}`),
  );
}
