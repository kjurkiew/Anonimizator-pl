const W9 = [8, 9, 2, 3, 4, 5, 6, 7];
const W14 = [2, 4, 8, 5, 0, 9, 7, 3, 6, 1, 2, 4, 8];

function check(s: string, weights: number[]): number {
  let sum = 0;
  for (let i = 0; i < weights.length; i++) sum += Number(s[i]) * weights[i]!;
  const r = sum % 11;
  return r === 10 ? 0 : r;
}

export function isValidRegon(value: string): boolean {
  const s = value.replace(/[\s-]/g, '');
  if (/^\d{9}$/.test(s)) return check(s, W9) === Number(s[8]);
  if (/^\d{14}$/.test(s)) {
    return check(s, W9) === Number(s[8]) && check(s, W14) === Number(s[13]);
  }
  return false;
}

export function regonCheckDigit(prefix: string): number {
  return prefix.length === 8 ? check(prefix, W9) : check(prefix, W14);
}
