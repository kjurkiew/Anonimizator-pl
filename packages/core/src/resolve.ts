import type { EntityType } from './types';

/** Higher wins when confidence and length tie. */
export const TYPE_PRIORITY: Record<EntityType, number> = {
  PESEL: 100,
  IBAN: 98,
  NIP: 96,
  KRS: 95,
  REGON: 94,
  ID_CARD: 93,
  PASSPORT: 92,
  CARD: 91,
  VIN: 90,
  LAND_REGISTRY: 89,
  EMAIL: 88,
  URL: 70,
  IP: 60,
  CASE_NUMBER: 75,
  ADDRESS: 85,
  COMPANY: 84,
  BIRTH_DATE: 80,
  PHONE: 78,
  PLATE: 77,
  PERSON: 72,
  CITY: 50,
  DATE: 40,
  SECRET: 97,
  DRIVING_LICENSE: 88,
  DOCUMENT: 87,
  FOREIGN_ID: 86,
  MAC: 65,
  HEALTH: 74,
  SENSITIVE: 73,
  PARCEL: 83,
  PRECINCT: 82,
  AMOUNT: 76,
  REFERENCE: 74,
  COORDINATES: 81,
  PARAMETER: 45,
  FARMER_ID: 87,
  TERM: 99,
};

export interface Resolvable {
  start: number;
  end: number;
  type: EntityType;
  confidence: number;
}

/**
 * Picks non-overlapping spans. Order: confidence (bucketed to 0.05), then length, then type priority.
 * Structural types (address, company) beat a person inside them even at slightly lower confidence.
 */
export function resolveOverlaps<T extends Resolvable>(spans: T[]): T[] {
  const score = (s: T) => {
    const containerBonus = s.type === 'ADDRESS' || s.type === 'COMPANY' ? 0.06 : 0;
    return Math.round((s.confidence + containerBonus) * 20) / 20;
  };
  const sorted = [...spans].sort(
    (a, b) =>
      score(b) - score(a) ||
      b.end - b.start - (a.end - a.start) ||
      TYPE_PRIORITY[b.type] - TYPE_PRIORITY[a.type] ||
      a.start - b.start,
  );
  const chosen: T[] = [];
  for (const s of sorted) {
    if (s.end <= s.start) continue;
    if (chosen.some((c) => s.start < c.end && c.start < s.end)) continue;
    chosen.push(s);
  }
  return chosen.sort((a, b) => a.start - b.start);
}
