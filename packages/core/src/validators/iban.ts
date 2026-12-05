/** Expected IBAN lengths for countries likely to appear in Polish documents. */
const LENGTHS: Record<string, number> = {
  PL: 28,
  DE: 22,
  GB: 22,
  FR: 27,
  IT: 27,
  ES: 24,
  NL: 18,
  BE: 16,
  AT: 20,
  CZ: 24,
  SK: 24,
  LT: 20,
  LV: 21,
  EE: 20,
  IE: 22,
  PT: 25,
  SE: 24,
  DK: 18,
  FI: 18,
  NO: 15,
  CH: 21,
  LU: 20,
  HU: 28,
  RO: 24,
  BG: 22,
  HR: 21,
  SI: 19,
  GR: 27,
  CY: 28,
  MT: 31,
  UA: 29,
};

function mod97(numeric: string): number {
  let rem = 0;
  for (const ch of numeric) rem = (rem * 10 + Number(ch)) % 97;
  return rem;
}

function toNumeric(s: string): string {
  let out = '';
  for (const ch of s) {
    const c = ch.charCodeAt(0);
    out += c >= 65 && c <= 90 ? String(c - 55) : ch;
  }
  return out;
}

/** Validates an IBAN. A bare 26-digit Polish NRB is accepted and treated as PL. */
export function isValidIban(value: string): boolean {
  let s = value.replace(/[\s-]/g, '').toUpperCase();
  if (/^\d{26}$/.test(s)) s = 'PL' + s;
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
  const len = LENGTHS[s.slice(0, 2)];
  if (len !== undefined && s.length !== len) return false;
  return mod97(toNumeric(s.slice(4) + s.slice(0, 4))) === 1;
}

/** Computes the two check digits for a Polish NRB body (24 digits after the check digits). */
export function nrbCheckDigits(body24: string): string {
  const r = mod97(toNumeric(body24 + 'PL00'));
  return String(98 - r).padStart(2, '0');
}
