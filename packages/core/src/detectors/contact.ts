import { titleCase } from '../lexicon';
import { before, matches, type Detector, type RawSpan } from './context';

export const detectEmail: Detector = ({ text }) => {
  const out: RawSpan[] = [];
  for (const m of matches(
    /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g,
    text,
  )) {
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'EMAIL',
      confidence: 0.99,
      source: 'email',
    });
  }
  return out;
};

const PUBLIC_DOMAINS =
  /(gov\.pl|sejm\.gov|isap|europa\.eu|eur-lex|wikipedia\.org|ms\.gov|orzeczenia\.|sn\.pl|trybunal\.gov|nsa\.gov|uodo\.gov|biznes\.gov|ceidg|ekrs|krs\.ms)/i;

export const detectUrl: Detector = ({ text, lexicon }) => {
  const out: RawSpan[] = [];
  for (const m of matches(/\b(?:https?:\/\/|www\.)[^\s<>"„”«»]+/gi, text)) {
    let v = m[0];
    while (/[.,;:!?)\]}'’]$/.test(v)) v = v.slice(0, -1);
    const conf = PUBLIC_DOMAINS.test(v) ? 0.4 : 0.85;
    out.push({
      start: m.index,
      end: m.index + v.length,
      type: 'URL',
      confidence: conf,
      source: 'url',
    });
    out.push(...slugPersons(v, m.index, lexicon.firstNames));
  }
  return out;
};

/**
 * Names in URL paths: /users/jan-kowalski/ or /profil/anna_nowak. A path segment counts when its
 * first part is a known first name. The span covers only the slug, so it wins over the whole URL
 * and the rest of the address stays readable.
 */
function slugPersons(url: string, offset: number, firstNames: ReadonlyMap<string, 'm' | 'f'>) {
  const out: RawSpan[] = [];
  const pathStart = url.search(/(?<!\/)\/(?!\/)/);
  if (pathStart < 0) return out;
  const re =
    /(?<=[/=])([a-ząćęłńóśźż]{2,})[-_.]([a-ząćęłńóśźż]{3,}(?:-[a-ząćęłńóśźż]{3,})?)(?=[/?#&.]|$)/giu;
  re.lastIndex = pathStart;
  let m: RegExpExecArray | null;
  while ((m = re.exec(url))) {
    const first = m[1]!.toLocaleLowerCase('pl');
    const gender = firstNames.get(first);
    if (!gender) continue;
    out.push({
      start: offset + m.index,
      end: offset + m.index + m[0].length,
      type: 'PERSON',
      confidence: 0.9,
      source: 'url-slug',
      person: { first: titleCase(first), surname: titleCase(m[2]!), gender },
    });
  }
  return out;
}

/** Hardware (MAC) addresses: 00:1B:44:11:3A:B7, 00-1B-44-11-3A-B7, 001b.4411.3ab7. */
export const detectMac: Detector = ({ text }) => {
  const out: RawSpan[] = [];
  const re =
    /(?<![0-9A-Fa-f:.-])(?:[0-9A-Fa-f]{2}([:-])(?:[0-9A-Fa-f]{2}\1){4}[0-9A-Fa-f]{2}|[0-9A-Fa-f]{4}\.[0-9A-Fa-f]{4}\.[0-9A-Fa-f]{4})(?![0-9A-Fa-f:.-])/g;
  for (const m of matches(re, text)) {
    // Twelve plain digits with dots are more likely a number than a MAC; require a hex letter or a label.
    const label = /(mac|karty sieciow|ethernet|wi-?fi)/.test(before(text, m.index, 25));
    if (!/[A-Fa-f]/.test(m[0]) && !label && !/[:-]/.test(m[0])) continue;
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'MAC',
      confidence: 0.95,
      source: 'mac',
    });
  }
  return out;
};

export const detectIp: Detector = ({ text }) => {
  const out: RawSpan[] = [];
  for (const m of matches(
    /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.]\d)/g,
    text,
  )) {
    // Skip things that look like dates (12.03.2020.1) or legal references.
    const ctx = /(ip|adres|serwer|host|log)/.test(before(text, m.index, 30));
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'IP',
      confidence: ctx ? 0.95 : 0.75,
      source: 'ipv4',
    });
  }
  for (const m of matches(/(?<![\w:])(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}(?![\w:])/g, text)) {
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'IP',
      confidence: 0.9,
      source: 'ipv6',
    });
  }
  return out;
};

export const detectPhone: Detector = ({ text }) => {
  const out: RawSpan[] = [];
  const ND = '(?<![\\d\\p{L}+/.-])';
  const NDA = '(?![\\d\\p{L}]|[./-]\\d)';
  const mobile = new RegExp(
    `${ND}(?:(?:\\+|00)48[ -]?)?(?:\\d{3}[ -]\\d{3}[ -]\\d{3}|\\d{9}|\\(?\\d{2}\\)?[ -]\\d{3}[ -]\\d{2}[ -]\\d{2}|\\d{2}[ -]\\d{3}[ -]\\d{2}[ -]\\d{2})${NDA}`,
    'gu',
  );
  for (const m of matches(mobile, text)) {
    const v = m[0];
    // Context only after the last digit before the match, so "PESEL 123…, tel. 501…" is not blocked.
    const raw = before(text, m.index, 25);
    const b = raw.slice(raw.search(/\d[^\d]*$/) + 1);
    if (/(nip|regon|krs|pesel|konto|rachun|sygn|nr akt|faktur|kw )/.test(b)) continue;
    const intl = /^(\+|00)48/.test(v);
    const ctx = /(tel|telefon|kom\.|komórk|fax|sms|dzwon|kontakt)/.test(b);
    const grouped = /[ -]/.test(v);
    const conf = intl || ctx ? 0.97 : grouped ? 0.88 : 0.7;
    out.push({
      start: m.index,
      end: m.index + v.length,
      type: 'PHONE',
      confidence: conf,
      source: 'phone',
    });
  }
  // Foreign numbers: +1 (555) 234-5678, +44 20 7946 0958, +49 30 901820. Polish +48 is handled above.
  const foreign =
    /(?<![\d\p{L}+])(?:\+|00)(?!48)([1-9]\d{0,2})[ -]?(?:\(\d{1,4}\)[ -]?)?\d{2,4}(?:[ -]?\d{2,4}){1,4}(?![\d\p{L}])/gu;
  for (const m of matches(foreign, text)) {
    const n = m[0].replace(/\D/g, '').length;
    if (n < 8 || n > 15) continue;
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'PHONE',
      confidence: 0.93,
      source: 'phone-intl',
    });
  }
  return out;
};
