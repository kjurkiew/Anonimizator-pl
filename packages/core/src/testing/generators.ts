/**
 * Deterministic generators of synthetic identifiers for tests and the corpus.
 * Nothing here is real personal data: numbers are random and only satisfy checksums.
 */
import {
  idCardCheckDigit,
  nipCheckDigit,
  nrbCheckDigits,
  peselChecksum,
  regonCheckDigit,
} from '../validators';

/** Small seeded PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Rand = () => number;

export function int(r: Rand, min: number, max: number): number {
  return min + Math.floor(r() * (max - min + 1));
}

export function pick<T>(r: Rand, list: readonly T[]): T {
  return list[Math.floor(r() * list.length)]!;
}

function digits(r: Rand, n: number): string {
  let s = '';
  for (let i = 0; i < n; i++) s += String(int(r, 0, 9));
  return s;
}

export function genPesel(r: Rand, sex?: 'K' | 'M'): string {
  const year = int(r, 1930, 2015);
  const month = int(r, 1, 12);
  const day = int(r, 1, 28);
  const mm = year >= 2000 ? month + 20 : month;
  let serial = digits(r, 3);
  let sexDigit = int(r, 0, 9);
  if (sex === 'K' && sexDigit % 2 === 1) sexDigit = (sexDigit + 1) % 10;
  if (sex === 'M' && sexDigit % 2 === 0) sexDigit = sexDigit + 1;
  serial += String(sexDigit);
  const first10 =
    String(year % 100).padStart(2, '0') +
    String(mm).padStart(2, '0') +
    String(day).padStart(2, '0') +
    serial;
  return first10 + peselChecksum(first10);
}

export function genNip(r: Rand): string {
  for (;;) {
    const first9 = String(int(r, 1, 9)) + digits(r, 8);
    const c = nipCheckDigit(first9);
    if (c !== 10) return first9 + c;
  }
}

export function formatNip(nip: string, style: number): string {
  if (style === 1)
    return `${nip.slice(0, 3)}-${nip.slice(3, 6)}-${nip.slice(6, 8)}-${nip.slice(8)}`;
  if (style === 2)
    return `${nip.slice(0, 3)}-${nip.slice(3, 5)}-${nip.slice(5, 7)}-${nip.slice(7)}`;
  if (style === 3) return `PL${nip}`;
  return nip;
}

export function genRegon(r: Rand, long = false): string {
  const p8 = String(int(r, 1, 9)) + digits(r, 7);
  const r9 = p8 + regonCheckDigit(p8);
  if (!long) return r9;
  const p13 = r9 + digits(r, 4);
  return p13 + regonCheckDigit(p13);
}

export function genKrs(r: Rand): string {
  return '0000' + digits(r, 6);
}

export function genNrb(r: Rand): string {
  const body = '1' + digits(r, 7) + digits(r, 16);
  return nrbCheckDigits(body) + body;
}

export function formatIban(nrb: string, withPl: boolean, spaced: boolean): string {
  const s = nrb;
  const spacedBody = `${s.slice(0, 2)} ${s.slice(2).replace(/(\d{4})(?=\d)/g, '$1 ')}`;
  return (withPl ? 'PL' : '') + (spaced ? spacedBody : s);
}

const LETTERS = 'ABCDEFGHIJKLMNOPRSTUWXYZ';
export function genIdCard(r: Rand): string {
  const letters =
    pick(r, LETTERS.split('')) + pick(r, LETTERS.split('')) + pick(r, LETTERS.split(''));
  const d5 = digits(r, 5);
  return letters + idCardCheckDigit(letters, d5) + d5;
}

export function genLuhn(r: Rand, length = 16): string {
  const body = '4' + digits(r, length - 2);
  let sum = 0;
  let double = true;
  for (let i = body.length - 1; i >= 0; i--) {
    let d = Number(body[i]);
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return body + ((10 - (sum % 10)) % 10);
}

export function genPhone(r: Rand, style: number): string {
  const n = String(int(r, 5, 8)) + digits(r, 8);
  if (style === 0) return `${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`;
  if (style === 1) return `+48 ${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`;
  if (style === 2) return `${n.slice(0, 3)}-${n.slice(3, 6)}-${n.slice(6)}`;
  return `+48${n}`;
}

/** Corrupts one digit so the checksum fails. */
export function corrupt(value: string, r: Rand): string {
  const idx = [...value].map((c, i) => (/\d/.test(c) ? i : -1)).filter((i) => i >= 0);
  const i = pick(r, idx);
  const d = Number(value[i]);
  return value.slice(0, i) + String((d + 1 + int(r, 0, 7)) % 10) + value.slice(i + 1);
}
