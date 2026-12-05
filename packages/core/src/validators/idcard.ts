const WEIGHTS = [7, 3, 1, 9, 7, 3, 1, 7, 3];

function value(ch: string): number {
  const c = ch.charCodeAt(0);
  if (c >= 48 && c <= 57) return c - 48;
  return c - 55; // A=10 … Z=35
}

/** Polish ID card number: three letters, six digits; the first digit is the check digit. */
export function isValidIdCard(input: string): boolean {
  const s = input.replace(/\s/g, '').toUpperCase();
  if (!/^[A-Z]{3}\d{6}$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += value(s[i]!) * WEIGHTS[i]!;
  return sum % 10 === 0;
}

export function idCardCheckDigit(letters: string, digits5: string): number {
  const s = letters + '0' + digits5;
  let sum = 0;
  for (let i = 0; i < 9; i++) if (i !== 3) sum += value(s[i]!) * WEIGHTS[i]!;
  return sum % 10;
}
