const WEIGHTS = [1, 3, 7, 9, 1, 3, 7, 9, 1, 3];

export interface PeselInfo {
  valid: boolean;
  checksumOk: boolean;
  birthDate?: { year: number; month: number; day: number };
  sex?: 'K' | 'M';
}

/** Decodes the century from the month field: +80 → 1800s, +0 → 1900s, +20 → 2000s, +40 → 2100s, +60 → 2200s. */
function decodeDate(digits: number[]): { year: number; month: number; day: number } | undefined {
  const yy = digits[0]! * 10 + digits[1]!;
  let mm = digits[2]! * 10 + digits[3]!;
  const dd = digits[4]! * 10 + digits[5]!;
  let century: number;
  if (mm >= 81 && mm <= 92) {
    century = 1800;
    mm -= 80;
  } else if (mm >= 1 && mm <= 12) {
    century = 1900;
  } else if (mm >= 21 && mm <= 32) {
    century = 2000;
    mm -= 20;
  } else if (mm >= 41 && mm <= 52) {
    century = 2100;
    mm -= 40;
  } else if (mm >= 61 && mm <= 72) {
    century = 2200;
    mm -= 60;
  } else {
    return undefined;
  }
  const year = century + yy;
  const date = new Date(Date.UTC(year, mm - 1, dd));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== mm - 1 || date.getUTCDate() !== dd) {
    return undefined;
  }
  return { year, month: mm, day: dd };
}

export function peselChecksum(first10: string): number {
  let sum = 0;
  for (let i = 0; i < 10; i++) sum += Number(first10[i]) * WEIGHTS[i]!;
  return (10 - (sum % 10)) % 10;
}

export function validatePesel(value: string): PeselInfo {
  const s = value.replace(/\D/g, '');
  if (s.length !== 11) return { valid: false, checksumOk: false };
  const digits = [...s].map(Number);
  const checksumOk = peselChecksum(s) === digits[10];
  const birthDate = decodeDate(digits);
  const sex = digits[9]! % 2 === 0 ? 'K' : 'M';
  return { valid: checksumOk && !!birthDate, checksumOk, birthDate, sex };
}

export function isValidPesel(value: string): boolean {
  return validatePesel(value).valid;
}
