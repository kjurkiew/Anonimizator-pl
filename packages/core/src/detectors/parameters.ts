import { leftContext, matches, type Detector, type RawSpan } from './context';

const UNITS = [
  'MWh/rok',
  'MWh/a',
  'GWh/rok',
  'MWe',
  'MWel',
  'MWt',
  'MWh',
  'GWh',
  'kWe',
  'kWp',
  'kWh',
  'kW',
  'MW',
  'Nm3/h',
  'Nm³/h',
  'm3/h',
  'm³/h',
  'm3/d',
  'm3/rok',
  'm3',
  'm³',
  't/rok',
  't/a',
  't/d',
  'Mg/rok',
  'Mg/a',
]
  .sort((a, b) => b.length - a.length)
  .map((u) => u.replace(/[/]/g, '\\/'));

const PARAMETER = new RegExp(
  `(?<![\\d\\p{L},.])(\\d{1,3}(?: \\d{3})+|\\d+)(?:[.,]\\d+)?\\s*(?:${UNITS.join('|')})(?![\\p{L}\\d])`,
  'gu',
);

/**
 * Technical parameters of an installation: electrical and thermal power, energy per year, gas
 * flow, volumes and feedstock per year. Replaced only with the "hideParameters" option.
 */
export const detectParameters: Detector = ({ text }) => {
  const out: RawSpan[] = [];
  for (const m of matches(PARAMETER, text)) {
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'PARAMETER',
      confidence: 0.9,
      source: 'parameter',
      key: 'PARAMETER:' + m[0].replace(/\s+/g, '').replace(',', '.').toLocaleLowerCase('pl'),
    });
  }
  return out;
};

const FARMER_LABEL =
  /(?:numer\p{L}*\s+identyfikacyjn\p{L}*(?:\s+producenta)?|(?:nr|numer\p{L}*)\.?\s+producenta(?:\s+rolnego)?|(?:^|[^\p{L}])(?:nr\s+)?ep)\s*[:.]?\s*$/u;

/** ARiMR farmer number: 9 digits after "numer identyfikacyjny producenta", "nr producenta", "EP". */
export const detectFarmerIds: Detector = (ctx) => {
  const out: RawSpan[] = [];
  for (const m of matches(/(?<![\d\p{L}])\d{3}[ -]?\d{3}[ -]?\d{3}(?![\d\p{L}])/gu, ctx.text)) {
    if (!FARMER_LABEL.test(leftContext(ctx, m.index, 50))) continue;
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'FARMER_ID',
      confidence: 0.93,
      source: 'farmer-id',
    });
  }
  return out;
};
