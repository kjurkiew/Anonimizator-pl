import {
  isValidIban,
  isValidIdCard,
  isValidLuhn,
  isValidNip,
  isValidRegon,
  validatePesel,
  isVinFormat,
  hasVinCheckDigit,
} from '../validators';
import { after, before, leftContext, matches, type Detector, type RawSpan } from './context';

const ND = '(?<![\\d\\p{L}])';
const NDA = '(?![\\d\\p{L}])';

function digits(s: string): string {
  return s.replace(/\D/g, '');
}

export const detectPesel: Detector = (ctx) => {
  const { text } = ctx;
  const out: RawSpan[] = [];
  // A leading + means an international phone number (+48…), not a PESEL.
  for (const m of matches(new RegExp(`(?<![\\d\\p{L}+])\\d{11}${NDA}`, 'gu'), text)) {
    const info = validatePesel(m[0]);
    const hasCtx = /pesel/.test(leftContext(ctx, m.index, 25));
    if (info.valid)
      out.push({
        start: m.index,
        end: m.index + 11,
        type: 'PESEL',
        confidence: 0.99,
        source: 'pesel',
      });
    else if (hasCtx)
      out.push({
        start: m.index,
        end: m.index + 11,
        type: 'PESEL',
        confidence: 0.75,
        source: 'pesel-context',
      });
  }
  // PESEL written with spaces after a "PESEL" label: 800101 12345.
  for (const m of matches(new RegExp(`${ND}\\d{6}[ -]\\d{5}${NDA}`, 'gu'), text)) {
    if (/pesel/.test(leftContext(ctx, m.index, 25)) && validatePesel(digits(m[0])).checksumOk) {
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        type: 'PESEL',
        confidence: 0.97,
        source: 'pesel-spaced',
      });
    }
  }
  return out;
};

export const detectNip: Detector = (ctx) => {
  const { text } = ctx;
  const out: RawSpan[] = [];
  const re = new RegExp(
    `${ND}(?:PL[ ]?)?(?:\\d{3}-\\d{3}-\\d{2}-\\d{2}|\\d{3}-\\d{2}-\\d{2}-\\d{3}|\\d{3} \\d{3} \\d{2} \\d{2}|\\d{10})${NDA}`,
    'gu',
  );
  for (const m of matches(re, text)) {
    const ctxText = leftContext(ctx, m.index, 25);
    const d = digits(m[0]);
    // KRS numbers are handled separately; only a KRS label in this segment counts, because a
    // table header such as "NIP / REGON / KRS" is not about this number.
    if (/krs/.test(before(text, m.index, 25))) continue;
    const nipCtx = /nip/.test(ctxText);
    if (isValidNip(d)) {
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        type: 'NIP',
        confidence: nipCtx ? 0.99 : /^\d{10}$/.test(m[0]) ? 0.85 : 0.95,
        source: 'nip',
      });
    } else if (nipCtx) {
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        type: 'NIP',
        confidence: 0.7,
        source: 'nip-context',
      });
    }
  }
  return out;
};

export const detectRegon: Detector = (ctx) => {
  const { text } = ctx;
  const out: RawSpan[] = [];
  for (const m of matches(
    new RegExp(`${ND}(?:\\d{14}|\\d{9}|\\d{3}[ -]\\d{3}[ -]\\d{3})${NDA}`, 'gu'),
    text,
  )) {
    const d = digits(m[0]);
    const labelled = /regon/.test(leftContext(ctx, m.index, 25));
    if (!isValidRegon(d)) {
      // A wrong checksum after a REGON label is still a REGON (typo or made-up test data).
      if (labelled)
        out.push({
          start: m.index,
          end: m.index + m[0].length,
          type: 'REGON',
          confidence: 0.75,
          source: 'regon-context',
        });
      continue;
    }
    if (labelled)
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        type: 'REGON',
        confidence: 0.98,
        source: 'regon',
      });
    else if (d.length === 14)
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        type: 'REGON',
        confidence: 0.8,
        source: 'regon14',
      });
  }
  return out;
};

export const detectKrs: Detector = (ctx) => {
  const { text } = ctx;
  const out: RawSpan[] = [];
  for (const m of matches(new RegExp(`${ND}\\d{10}${NDA}`, 'gu'), text)) {
    const hasCtx = /krs/.test(leftContext(ctx, m.index, 25));
    if (hasCtx)
      out.push({ start: m.index, end: m.index + 10, type: 'KRS', confidence: 0.97, source: 'krs' });
    else if (m[0].startsWith('0000'))
      out.push({
        start: m.index,
        end: m.index + 10,
        type: 'KRS',
        confidence: 0.8,
        source: 'krs-zeros',
      });
  }
  return out;
};

export const detectIban: Detector = (ctx) => {
  const { text } = ctx;
  const out: RawSpan[] = [];
  const pl = new RegExp(`${ND}(?:PL[ ]?)?\\d{2}(?:[ ]?\\d{4}){6}${NDA}`, 'gu');
  for (const m of matches(pl, text)) {
    if (isValidIban(m[0]))
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        type: 'IBAN',
        confidence: 0.99,
        source: 'iban',
      });
    else if (
      /(kont[oauy]|rachun|iban|nrb|przelew|wpłat|bank)/.test(leftContext(ctx, m.index, 30)) ||
      /^(?:PL[ ]?)?\d{2}(?: \d{4}){6}$/.test(m[0])
    ) {
      // 26 digits grouped as 2 + 6×4 is the printed NRB layout; nothing else in Polish documents
      // looks like that, so it counts even with a wrong checksum and no label.
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        type: 'IBAN',
        confidence: 0.75,
        source: 'iban-context',
      });
    }
  }
  const foreign = new RegExp(
    `${ND}(?!PL)[A-Z]{2}\\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,3})?${NDA}`,
    'gu',
  );
  for (const m of matches(foreign, text)) {
    if (isValidIban(m[0]))
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        type: 'IBAN',
        confidence: 0.97,
        source: 'iban-foreign',
      });
  }
  return out;
};

export const detectIdCard: Detector = (ctx) => {
  const { text } = ctx;
  const out: RawSpan[] = [];
  for (const m of matches(new RegExp(`${ND}[A-Z]{3}[ ]?\\d{6}${NDA}`, 'gu'), text)) {
    const hasCtx = /(dow[oó]d|dowodu|dowodem|legitymuj|seria|nr dok|id card)/.test(
      leftContext(ctx, m.index, 40),
    );
    if (isValidIdCard(m[0]))
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        type: 'ID_CARD',
        confidence: hasCtx ? 0.99 : 0.93,
        source: 'idcard',
      });
    else if (hasCtx)
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        type: 'ID_CARD',
        confidence: 0.7,
        source: 'idcard-context',
      });
  }
  return out;
};

export const detectPassport: Detector = (ctx) => {
  const { text } = ctx;
  const out: RawSpan[] = [];
  for (const m of matches(new RegExp(`${ND}[A-Z]{2}[ ]?\\d{7}${NDA}`, 'gu'), text)) {
    if (/paszport/.test(leftContext(ctx, m.index, 40))) {
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        type: 'PASSPORT',
        confidence: 0.92,
        source: 'passport-context',
      });
    }
  }
  return out;
};

export const detectCard: Detector = (ctx) => {
  const { text } = ctx;
  const out: RawSpan[] = [];
  for (const m of matches(
    new RegExp(`${ND}\\d{4}(?:[ -]?\\d{4}){2}[ -]?\\d{1,7}${NDA}`, 'gu'),
    text,
  )) {
    const d = digits(m[0]);
    if (d.length < 13 || d.length > 19) continue;
    // A CVV or expiry date right after the number is the strongest sign of a card.
    const cardTail = /^[^\n]{0,12}(cvv|cvc|exp|ważn)/.test(after(text, m.index + m[0].length, 20));
    const hasCtx =
      cardTail || /(kart|card|visa|mastercard|maestro|amex)/.test(leftContext(ctx, m.index, 40));
    if (isValidLuhn(d)) {
      if (hasCtx || d.length === 16)
        out.push({
          start: m.index,
          end: m.index + m[0].length,
          type: 'CARD',
          confidence: hasCtx ? 0.95 : 0.8,
          source: 'luhn',
        });
    } else if (cardTail && /^\d{4}([ -])\d{4}\1\d{4}\1\d{4}$/.test(m[0])) {
      // Printed 4-4-4-4 layout followed by a CVV or expiry date, but a wrong Luhn digit.
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        type: 'CARD',
        confidence: 0.8,
        source: 'card-context',
      });
    }
  }
  return out;
};

export const detectVin: Detector = (ctx) => {
  const { text } = ctx;
  const out: RawSpan[] = [];
  for (const m of matches(new RegExp(`${ND}[A-HJ-NPR-Z0-9]{17}${NDA}`, 'gu'), text)) {
    if (!isVinFormat(m[0])) continue;
    const hasCtx = /(vin|nadwozi|podwozi|pojazd|samoch)/.test(leftContext(ctx, m.index, 40));
    const check = hasVinCheckDigit(m[0]);
    if (hasCtx || check)
      out.push({
        start: m.index,
        end: m.index + 17,
        type: 'VIN',
        confidence: hasCtx ? 0.97 : 0.85,
        source: 'vin',
      });
  }
  return out;
};

const PLATE_PREFIX = /^[BCDEFGKLNOPRSTWZ]/;
export const detectPlate: Detector = (ctx) => {
  const { text } = ctx;
  const out: RawSpan[] = [];
  for (const m of matches(new RegExp(`${ND}[A-Z]{1,3}[ ]?[0-9A-Z]{4,5}${NDA}`, 'gu'), text)) {
    const v = m[0].replace(' ', '');
    if (!PLATE_PREFIX.test(v) || !/\d/.test(v) || v.length < 6 || v.length > 8) continue;
    const hasCtx = /(rejestracyjn|nr rej|tablic|pojazd|samoch|marki|auto |plate)/.test(
      leftContext(ctx, m.index, 50),
    );
    if (hasCtx)
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        type: 'PLATE',
        confidence: 0.9,
        source: 'plate-context',
      });
  }
  return out;
};

export const detectLandRegistry: Detector = (ctx) => {
  const { text } = ctx;
  const out: RawSpan[] = [];
  for (const m of matches(new RegExp(`${ND}[A-Z]{2}\\d[A-Z]\\/\\d{8}\\/\\d${NDA}`, 'gu'), text)) {
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'LAND_REGISTRY',
      confidence: 0.96,
      source: 'kw',
    });
  }
  return out;
};

/** Polish driving licence numbers: 12345/21/0451 (serial / year / issuing office). */
export const detectDrivingLicense: Detector = (ctx) => {
  const { text } = ctx;
  const out: RawSpan[] = [];
  for (const m of matches(new RegExp(`${ND}\\d{5}\\/\\d{2}\\/\\d{4}${NDA}`, 'gu'), text)) {
    const hasCtx = /(praw[aoe]m? jazdy|prawo jazdy|pr\. jazdy|driving|licencj)/.test(
      leftContext(ctx, m.index, 40),
    );
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'DRIVING_LICENSE',
      // Without a label the layout alone is reported but left for the user to decide.
      confidence: hasCtx ? 0.95 : 0.45,
      source: hasCtx ? 'driving-licence' : 'driving-licence-format',
    });
  }
  return out;
};

/**
 * Numbers of documents that identify a person through health or profession:
 * sick notes (ZUS ZLA / e-ZLA: "AZ 9928371") and the doctor's licence number (PWZ, 7 digits).
 */
export const detectDocuments: Detector = (ctx) => {
  const { text } = ctx;
  const out: RawSpan[] = [];
  const zla = new RegExp(
    `(?:\\bZLA|e-?ZLA|zwolnieni\\p{L}*\\s+lekarski\\p{L}*)[^.\\n]{0,25}?${ND}([A-Z]{2,3}[ ]?\\d{6,8})${NDA}`,
    'gu',
  );
  for (const m of matches(zla, text)) {
    const start = m.index + m[0].length - m[1]!.length;
    out.push({
      start,
      end: start + m[1]!.length,
      type: 'DOCUMENT',
      confidence: 0.93,
      source: 'zla',
    });
  }
  const pwz = new RegExp(
    `(?:\\bN?PWZ|prawa wykonywania zawodu)[\\s:.]*(?:nr\\.?\\s*)?${ND}(\\d{7})${NDA}`,
    'giu',
  );
  for (const m of matches(pwz, text)) {
    const start = m.index + m[0].length - 7;
    out.push({ start, end: start + 7, type: 'DOCUMENT', confidence: 0.95, source: 'pwz' });
  }
  return out;
};

/** US Social Security Number: 123-45-6789 (no 000/666/9xx area, no 00 group, no 0000 serial). */
export const detectForeignIds: Detector = (ctx) => {
  const { text } = ctx;
  const out: RawSpan[] = [];
  for (const m of matches(new RegExp(`${ND}(\\d{3})-(\\d{2})-(\\d{4})${NDA}`, 'gu'), text)) {
    const [, area, group, serial] = m;
    if (area === '000' || area === '666' || area!.startsWith('9')) continue;
    if (group === '00' || serial === '0000') continue;
    const hasCtx = /(ssn|social security|ubezpieczenia społecznego)/.test(
      leftContext(ctx, m.index, 30),
    );
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'FOREIGN_ID',
      confidence: hasCtx ? 0.97 : 0.6,
      source: hasCtx ? 'ssn' : 'ssn-format',
    });
  }
  return out;
};
