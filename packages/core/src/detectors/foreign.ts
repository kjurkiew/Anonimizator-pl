import { matches, type Detector, type RawSpan } from './context';

/**
 * Common English given names. The Polish dictionaries do not know them, so "Johnathan Doe" or
 * "Emily Clarke" would pass unnoticed. Lower-case; gender is only used for Polish inflection and
 * does not matter for these.
 */
const EN_FIRST_NAMES = new Set(
  `james john johnathan jonathan robert michael william david richard joseph thomas charles christopher
  daniel matthew anthony mark donald steven paul andrew joshua kenneth kevin brian george timothy ronald
  edward jason jeffrey ryan jacob gary nicholas eric stephen larry justin scott brandon benjamin samuel
  gregory alexander frank patrick raymond jack dennis jerry tyler aaron jose adam nathan henry douglas
  zachary peter kyle ethan walter noah jeremy christian keith roger terry gerald harold sean austin carl
  arthur lawrence dylan jesse jordan bryan billy joe bruce gabriel logan albert willie alan juan wayne
  elijah randy roy vincent ralph eugene russell bobby mason philip louis harry oliver liam lucas owen
  mary patricia jennifer linda elizabeth barbara susan jessica sarah karen lisa nancy betty margaret
  sandra ashley kimberly emily donna michelle carol amanda dorothy melissa deborah stephanie rebecca sharon
  laura cynthia kathleen amy angela shirley brenda emma pamela nicole samantha katherine christine helen
  debra rachel carolyn janet catherine maria heather diane ruth julie olivia joyce virginia victoria kelly
  lauren christina joan evelyn judith megan andrea cheryl hannah jacqueline martha gloria teresa ann sara
  madison frances kathryn janice jean abigail alice judy sophia grace denise amber doris marilyn danielle
  beverly isabella theresa diana natalie brittany charlotte marie kayla alexis lori jane chloe ava mia
  jane jake luke`
    .split(/\s+/)
    .filter(Boolean),
);

const CAP = "\\p{Lu}[\\p{Ll}'-]+";

/**
 * English-style names: a known English given name, an optional middle initial or name, and a
 * capitalised surname. Polish names are handled by the person detector with inflection.
 */
export const detectForeignPersons: Detector = ({ text, lexicon }) => {
  const out: RawSpan[] = [];
  const re = new RegExp(
    `(?<![\\p{L}])(${CAP})(?:\\s+(\\p{Lu}\\.|${CAP}))?\\s+(${CAP}(?:-${CAP})?)(?![\\p{L}])`,
    'gu',
  );
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const first = m[1]!.toLocaleLowerCase('pl');
    // Not a given name ("Podwykonawca Michael Turner"): retry from the next word.
    if (!EN_FIRST_NAMES.has(first) || lexicon.firstNames.has(first)) {
      // Polish first names (Adam, Maria, Anna…) are covered by the person detector with inflection.
      re.lastIndex = m.index + m[1]!.length;
      continue;
    }
    const surname = m[3]!;
    if (lexicon.isNonName(surname) || EN_FIRST_NAMES.has(surname.toLocaleLowerCase('pl'))) {
      // "Mary Jane" without a surname: not enough to call it a person.
      if (!m[2]) continue;
    }
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'PERSON',
      confidence: 0.85,
      source: 'foreign-name',
      person: { first: m[1]!, surname },
    });
  }
  return out;
};

const STREET_SUFFIX =
  '(?:Street|St\\.?|Avenue|Ave\\.?|Road|Rd\\.?|Boulevard|Blvd\\.?|Lane|Ln\\.?|Drive|Dr\\.?|Court|Ct\\.?|Terrace|Place|Pl\\.?|Way|Parkway|Highway|Square|Circle|Close|Crescent|Gardens|Row|Strasse|Straße)';
const US_ADDRESS = new RegExp(
  `(?<![\\d\\p{L}])\\d{1,6}[A-Z]?\\s+(?:[NSEW]\\.?\\s+)?(?:${CAP}\\s+){1,3}${STREET_SUFFIX}(?![\\p{L}])` +
    // Apartment, then city, then state + ZIP or a UK postcode.
    `(?:,?\\s+(?:Apt|Suite|Unit|Flat)\\.?\\s*#?\\w+)?` +
    `(?:,\\s*${CAP}(?:\\s${CAP})?(?![\\p{L}]))?` +
    `(?:,?\\s+[A-Z]{2}\\s+\\d{5}(?:-\\d{4})?)?`,
  'gu',
);

/** English-language street addresses: "742 Evergreen Terrace, Springfield", "10 Downing Street". */
export const detectForeignAddresses: Detector = ({ text }) => {
  const out: RawSpan[] = [];
  for (const m of matches(US_ADDRESS, text)) {
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'ADDRESS',
      confidence: 0.9,
      source: 'foreign-address',
    });
  }
  return out;
};
