import { before, matches, type Detector, type RawSpan } from './context';

const MONTHS =
  'stycznia|lutego|marca|kwietnia|maja|czerwca|lipca|sierpnia|września|października|listopada|grudnia|' +
  'styczeń|luty|marzec|kwiecień|maj|czerwiec|lipiec|sierpień|wrzesień|październik|listopad|grudzień';
const ROMAN = 'I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII';

export const DATE_RE = new RegExp(
  [
    '(?<![\\d.])(?:0?[1-9]|[12]\\d|3[01])[./-](?:0?[1-9]|1[0-2])[./-](?:19|20)\\d{2}(?:\\s?r\\.)?(?![\\d])',
    '(?<![\\d])(?:19|20)\\d{2}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\\d|3[01])(?![\\d])',
    `(?<![\\d])(?:0?[1-9]|[12]\\d|3[01])\\s(?:${MONTHS})\\s(?:19|20)\\d{2}(?:\\s?r\\.|\\sroku)?`,
    `(?<![\\d])(?:0?[1-9]|[12]\\d|3[01])\\s(?:${ROMAN})\\s(?:19|20)\\d{2}(?:\\s?r\\.)?`,
  ].join('|'),
  'giu',
);

const BIRTH = /(ur\.|urodzon|urodził|urodz\.|data urodzenia|dat[ay] ur\.|urodzin|\bur\s)/;

export const detectDates: Detector = ({ text, profile }) => {
  const out: RawSpan[] = [];
  let prevEnd = 0;
  for (const m of matches(DATE_RE, text)) {
    // Context only between the previous date and this one, so "ur. 1.01.1980, umowa z 2.02.2020" has one birth date.
    const b = text.slice(Math.max(prevEnd, m.index - 30), m.index).toLocaleLowerCase('pl');
    prevEnd = m.index + m[0].length;
    const birth = BIRTH.test(b);
    if (birth)
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        type: 'BIRTH_DATE',
        confidence: 0.96,
        source: 'birth-date',
      });
    else if (profile === 'strict')
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        type: 'DATE',
        confidence: 0.9,
        source: 'date',
      });
  }
  return out;
};

/** Repertoria used in Polish court case numbers. */
const REPERTORIA = new Set(
  `C Ca ACa Ns Nc Co Cz RC RNs RCa Nsm Nkd K Ka AKa AKz Kp Kz Kzw W Wz Ko Ks U Ua AUa P Pa APa Po GC GNs GCo Ga AGa
  GU GUp GZ GNc Gz SA FSK GSK OSK KK KZP CSK CZP UZP UK II IIK AGz ACz AKo Kow Ds Dsn Pr PR Nkd Npw Ok Kop Wkz WSNc
  Gnc Grz GW GR GUp GUu GUo GUz Nmo Nsm Nkd Opm`
    .split(/\s+/)
    .filter(Boolean),
);

export const detectCaseNumbers: Detector = ({ text }) => {
  const out: RawSpan[] = [];
  const re =
    /(?<![\p{L}\d])(?:(?:[IVXL]{1,6})\s+)?([A-Z][A-Za-z]{0,4})(?:\/[A-Z][a-z]{1,2})?\s+(\d{1,6})\/(\d{2,4})(?:\/[A-Z]{1,3})?(?![\d\p{L}])/gu;
  for (const m of matches(re, text)) {
    const rep = m[1]!;
    if (!REPERTORIA.has(rep)) continue;
    const ctx = /(sygn|akt|sprawy|sprawie|sygnatur)/.test(before(text, m.index, 30));
    const roman = /^[IVXL]+\s/.test(m[0]);
    if (!ctx && !roman) continue;
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'CASE_NUMBER',
      confidence: ctx ? 0.96 : 0.85,
      source: 'case-number',
    });
  }
  // Prosecution files: PR 1 Ds. 123.2021, PO I Ds 12.2020
  for (const m of matches(
    /(?<![\p{L}\d])(?:P[RO]\s+(?:\d|[IVX]+)\s+)?Ds\.?\s+\d{1,6}\.\d{4}(?:\.[A-Z]+)?(?![\d\p{L}])/gu,
    text,
  )) {
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'CASE_NUMBER',
      confidence: 0.9,
      source: 'case-number-ds',
    });
  }
  return out;
};
