import { leftContext, matches, type Detector, type RawSpan } from './context';

// Bounding box of Poland with a small margin.
const LAT = [48.9, 55];
const LON = [14, 24.2];
const inPoland = (lat: number, lon: number) =>
  lat >= LAT[0]! && lat <= LAT[1]! && lon >= LON[0]! && lon <= LON[1]!;

const TRIGGER = /(współrzędn|gps|wgs|lokalizacj|położeni|szerokoś|długoś|pinezk|mapa|punkt)/;

// 52.229676, 21.012229 · N 52.229676 E 21.012229 · 52.2297° N, 21.0122° E
const DECIMAL =
  /(?<![\d.,])(N\s*)?(\d{2}\.(\d{3,8}))(?:\s*°)?(?:\s*(N))?\s*[,;]?\s*(E\s*)?(\d{2}\.(\d{3,8}))(?:\s*°)?(?:\s*(E)(?![\p{L}]))?(?!\d|\.\d)/gu;
// 52,229676 21,012229 (decimal commas): only after a trigger.
const DECIMAL_COMMA = /(?<![\d.,])(\d{2},\d{4,8})\s*[;/]?\s+(\d{2},\d{4,8})(?![\d,])/gu;
const DMS_PART = `\\d{1,2}\\s*°\\s*\\d{1,2}\\s*['′]\\s*(?:\\d{1,2}(?:[.,]\\d+)?\\s*(?:"|″|''|”))?`;
const DMS = new RegExp(
  `(?<![\\p{L}\\d])(?:[NS]\\s*)?${DMS_PART}(?:\\s*[NS])?\\s*[,;]?\\s*(?:[EW]\\s*)?${DMS_PART}(?:\\s*[EW](?![\\p{L}]))?`,
  'gu',
);
// PL-1992 and PL-2000: X = 512345,12 Y = 7412345,67
const GRID =
  /(?<![\p{L}\d])[Xx]\s*[=:]\s*\d{6,7}(?:[.,]\d{1,3})?\s*(?:m\b)?\s*[,;]?\s*[Yy]\s*[=:]\s*\d{6,7}(?:[.,]\d{1,3})?(?:\s*m\b)?/gu;

/**
 * Coordinates of a site: WGS84 decimal degrees, degrees with minutes and seconds, and grid
 * coordinates in PL-1992 / PL-2000. Without a trigger word a decimal pair must lie in Poland and
 * have at least four decimal places, so ordinary numbers with a fraction are not taken.
 */
export const detectCoordinates: Detector = (ctx) => {
  const { text } = ctx;
  const out: RawSpan[] = [];
  const push = (start: number, end: number, confidence: number, source: string) => {
    if (out.some((s) => start < s.end && s.start < end)) return;
    out.push({ start, end, type: 'COORDINATES', confidence, source });
  };
  for (const m of matches(GRID, text)) push(m.index, m.index + m[0].length, 0.95, 'coord-grid');
  for (const m of matches(DMS, text)) push(m.index, m.index + m[0].length, 0.95, 'coord-dms');
  for (const m of matches(DECIMAL, text)) {
    const lat = Number(m[2]);
    const lon = Number(m[6]);
    if (!inPoland(lat, lon)) continue;
    const trigger = TRIGGER.test(leftContext(ctx, m.index, 40)) || !!(m[1] || m[4] || m[5] || m[8]);
    const precise = m[3]!.length >= 4 && m[7]!.length >= 4;
    if (!trigger && !precise) continue;
    push(m.index, m.index + m[0].length, trigger ? 0.95 : 0.88, 'coord-decimal');
  }
  for (const m of matches(DECIMAL_COMMA, text)) {
    const lat = Number(m[1]!.replace(',', '.'));
    const lon = Number(m[2]!.replace(',', '.'));
    if (!inPoland(lat, lon) || !TRIGGER.test(leftContext(ctx, m.index, 40))) continue;
    push(m.index, m.index + m[0].length, 0.9, 'coord-decimal');
  }
  return out;
};
