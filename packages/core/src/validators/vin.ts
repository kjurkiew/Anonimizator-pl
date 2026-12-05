const TRANSLIT: Record<string, number> = {
  A: 1,
  B: 2,
  C: 3,
  D: 4,
  E: 5,
  F: 6,
  G: 7,
  H: 8,
  J: 1,
  K: 2,
  L: 3,
  M: 4,
  N: 5,
  P: 7,
  R: 9,
  S: 2,
  T: 3,
  U: 4,
  V: 5,
  W: 6,
  X: 7,
  Y: 8,
  Z: 9,
};
const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

export function isVinFormat(value: string): boolean {
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(value) && /\d/.test(value) && /[A-Z]/.test(value);
}

/** North American check digit (position 9). European VINs often do not use it, so it only raises confidence. */
export function hasVinCheckDigit(value: string): boolean {
  if (!isVinFormat(value)) return false;
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const ch = value[i]!;
    const v = /\d/.test(ch) ? Number(ch) : TRANSLIT[ch]!;
    sum += v * WEIGHTS[i]!;
  }
  const r = sum % 11;
  const expected = r === 10 ? 'X' : String(r);
  return value[8] === expected;
}
