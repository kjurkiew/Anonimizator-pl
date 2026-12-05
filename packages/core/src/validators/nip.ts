const WEIGHTS = [6, 5, 7, 2, 3, 4, 5, 6, 7];

export function isValidNip(value: string): boolean {
  const s = value.replace(/^PL/i, '').replace(/[\s-]/g, '');
  if (!/^\d{10}$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(s[i]) * WEIGHTS[i]!;
  const check = sum % 11;
  if (check === 10) return false;
  return check === Number(s[9]);
}

export function nipCheckDigit(first9: string): number {
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(first9[i]) * WEIGHTS[i]!;
  return sum % 11;
}
