import { matches, type Detector, type RawSpan } from './context';

function span(
  start: number,
  end: number,
  type: RawSpan['type'],
  confidence: number,
  source: string,
): RawSpan {
  return { start, end, type, confidence, source };
}

/** Removes closing punctuation that ends the sentence rather than the value. */
function trimValue(value: string): string {
  return value.replace(/[,;)\]}”"']+$/u, '').replace(/\.$/u, '');
}

// Credentials introduced by a label: "hasło tymczasowe: X", "login administratora: X", "API key = X".
const LABELLED_SECRET =
  /(?<![\p{L}])(?:hasł[oaem]|hasla|haslo|password|passwd|pwd|pin|kod dostępu|token(?:u|em)?|klucz(?:a|em)?(?:\s+api)?|api[ _-]?key|secret|sekret|login|nazwa użytkownika|username)(?:\s+\p{Ll}+)?\s*[:=]\s*(\S{4,200})/giu;

// Key formats that are secret whatever the label: Stripe, GitHub, AWS, Google, Slack, OpenAI/Anthropic, JWT, PEM.
const KEY_FORMATS: Array<[RegExp, string]> = [
  [/\b[sprk]k_(?:live|test)_[A-Za-z0-9]{10,}/g, 'stripe-key'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}/g, 'github-token'],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}/g, 'github-token'],
  [/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, 'aws-key'],
  [/\bAIza[0-9A-Za-z_-]{35}/g, 'google-key'],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}/g, 'slack-token'],
  [/\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}/g, 'api-key'],
  [/\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, 'jwt'],
  [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
    'private-key',
  ],
];

/** Passwords, API keys, tokens, logins after a label and the card security code (CVV/CVC). */
export const detectSecrets: Detector = ({ text }) => {
  const out: RawSpan[] = [];
  for (const m of matches(LABELLED_SECRET, text)) {
    const value = trimValue(m[1]!);
    // A marker from an earlier run, a placeholder or "brak" (none) is not a secret.
    if (value.length < 4 || /^\[/.test(value) || /^(?:brak|nie|n\/a|none|-+)$/i.test(value))
      continue;
    const start = m.index + m[0].length - m[1]!.length;
    out.push(span(start, start + value.length, 'SECRET', 0.92, 'labelled-secret'));
  }
  for (const [re, source] of KEY_FORMATS) {
    for (const m of matches(re, text)) {
      out.push(span(m.index, m.index + m[0].length, 'SECRET', 0.97, source));
    }
  }
  for (const m of matches(/(?<![\p{L}])(?:CVV2?|CVC2?|CID)\s*[:=]?\s*(\d{3,4})(?!\d)/gu, text)) {
    const start = m.index + m[0].length - m[1]!.length;
    out.push(span(start, start + m[1]!.length, 'SECRET', 0.95, 'cvv'));
  }
  return out;
};

// Illness stems. Each must be specific enough that a match in a document is about someone's health.
const DISEASES = [
  'cukrzyc\\p{L}*(?:\\s+typu\\s+(?:[12]|I{1,2}))?',
  'nadciśnieni\\p{L}*(?:\\s+tętnicz\\p{L}*)?',
  'astm\\p{L}*(?:\\s+oskrzelow\\p{L}*)?',
  'depresj\\p{L}*',
  'schizofreni\\p{L}*',
  'padaczk\\p{L}*',
  'epileps\\p{L}*',
  'nowotw[oó]r\\p{L}*(?:\\s+złośliw\\p{L}*)?',
  'białaczk\\p{L}*',
  'chłonia\\p{L}*',
  'czernia\\p{L}*',
  'rak(?:a|iem|u)?\\s+(?:piersi|płuc|jelita|prostaty|szyjki\\s+macicy|skóry|trzustki|żołądka|nerki|krtani)',
  'gruźlic\\p{L}*',
  'żółtacz\\p{L}*',
  'stwardnieni\\p{L}*\\s+rozsian\\p{L}*',
  'chorob\\p{L}*\\s+(?:Alzheimera|Parkinsona|Crohna|Leśniowskiego-Crohna|Hashimoto|Gravesa|wieńcow\\p{L}*|afektywn\\p{L}*\\s+dwubiegunow\\p{L}*|nowotworow\\p{L}*|psychiczn\\p{L}*)',
  'zawał\\p{L}*\\s+(?:serca|mięśnia\\s+sercowego)',
  'udar\\p{L}*\\s+mózgu',
  'alkoholizm\\p{L}*',
  'uzależnieni\\p{L}*\\s+od\\s+\\p{L}+',
  '(?:alergi|uczuleni)\\p{L}*\\s+na\\s+\\p{L}+',
  'niepełnosprawnoś\\p{L}*(?:\\s+w\\s+stopniu\\s+\\p{L}+)?',
  'anoreksj\\p{L}*',
  'bulimi\\p{L}*',
  'autyzm\\p{L}*',
  'HIV',
  'AIDS',
  'WZW\\s*[ABC]',
];
const DISEASE_RE = new RegExp(`(?<![\\p{L}])(?:${DISEASES.join('|')})(?![\\p{L}])`, 'giu');
// "Rozpoznanie: …" up to the bracket, comma or end of the sentence. A dot before a digit is the
// decimal point of an ICD-10 code ("J45.0 astma"), not the end of the sentence.
const DIAGNOSIS_RE =
  /(?<![\p{L}])(?:rozpoznani[ea]|diagnoz[aęy]|choruje na)\s*:?\s+((?:[^(,;.\n]|\.(?=\d)){3,80})/giu;
// The label is matched without regard to case, the code itself only in upper case (a sticky regex
// run right after the label). The subcode is a dot and a digit, then up to three digits or letters
// (ICD-10-CM: "S72.001A"); a dot with no digit after it ends the sentence and stays outside.
const ICD_LABEL_RE = /(?<![\p{L}])(?:ICD-?1[01]|kod(?:em)? choroby|rozpoznani[ea])[\s:]*/giu;
const ICD_CODE_RE = /[A-TV-Z]\d{2}(?:\.\d[\dA-Z]{0,3})?(?![\d\p{L}])/uy;
const BLOOD_RE = /(?<![\p{L}])grup[aąęy]\s+krwi\s*:?\s*((?:0|AB|A|B)\s*Rh\s*[+\-−–]?)/giu;

/** Health data (art. 9 GDPR): diagnoses, ICD-10 codes, blood group, named illnesses and allergies. */
export const detectHealth: Detector = ({ text }) => {
  const out: RawSpan[] = [];
  for (const m of matches(DIAGNOSIS_RE, text)) {
    const value = m[1]!.trimEnd();
    const start = m.index + m[0].length - m[1]!.length;
    out.push(span(start, start + value.length, 'HEALTH', 0.9, 'diagnosis'));
  }
  for (const m of matches(ICD_LABEL_RE, text)) {
    const start = m.index + m[0].length;
    ICD_CODE_RE.lastIndex = start;
    const code = ICD_CODE_RE.exec(text);
    if (code) out.push(span(start, start + code[0].length, 'HEALTH', 0.92, 'icd10'));
  }
  for (const m of matches(BLOOD_RE, text)) {
    const start = m.index + m[0].length - m[1]!.length;
    out.push(span(start, start + m[1]!.trimEnd().length, 'HEALTH', 0.9, 'blood-group'));
  }
  for (const m of matches(DISEASE_RE, text)) {
    out.push(span(m.index, m.index + m[0].length, 'HEALTH', 0.85, 'illness'));
  }
  return out;
};

const PROPER = "\\p{Lu}[\\p{L}'-]*";
// "partii Nowa Przyszłość", "członek Związku Zawodowego Pracowników IT „Solidarność”", "NSZZ „Solidarność”".
const PARTY_RE = new RegExp(
  `(?<![\\p{L}])(?:parti[aiię]|partią|ugrupowani[ae]|stronnictw[aoie])\\s+((?:„[^”]{2,60}”|${PROPER})(?:\\s+(?:${PROPER}|i|na|dla))*)`,
  'gu',
);
const UNION_RE = new RegExp(
  `(?<![\\p{L}])(?:NSZZ|Związ\\p{L}*\\s+Zawodow\\p{L}*|związ\\p{L}*\\s+zawodow\\p{L}*)(?:\\s+(?:${PROPER}|[A-Z]{2,5}|i|w|na))*(?:\\s*„[^”]{1,60}”)?`,
  'gu',
);
const RELIGION_RE =
  /(?<![\p{L}])wyznani[ae]\s+((?:rzymsko|grecko|ewangelicko)?-?\p{Ll}+(?:ego|ej|e|a|y|i)\b(?:\s+\p{Ll}+(?:ego|ej))?)/gu;

/** Other special categories (art. 9 GDPR): political party, trade union membership, religion. */
export const detectSpecialCategories: Detector = ({ text }) => {
  const out: RawSpan[] = [];
  for (const m of matches(PARTY_RE, text)) {
    const value = m[1]!.replace(/\s+(?:i|na|dla)$/u, '');
    const start = m.index + m[0].length - m[1]!.length;
    out.push(span(start, start + value.length, 'SENSITIVE', 0.85, 'party'));
  }
  for (const m of matches(UNION_RE, text)) {
    const value = m[0].replace(/\s+(?:i|w|na)$/u, '');
    // "związek zawodowy" alone, without a name, says nothing about a specific membership.
    if (!/[„A-ZĄĆĘŁŃÓŚŹŻ]/u.test(value.replace(/^\S+\s+\S+/u, '')) && !value.startsWith('NSZZ'))
      continue;
    out.push(span(m.index, m.index + value.length, 'SENSITIVE', 0.85, 'trade-union'));
  }
  for (const m of matches(RELIGION_RE, text)) {
    const start = m.index + m[0].length - m[1]!.length;
    out.push(span(start, start + m[1]!.length, 'SENSITIVE', 0.8, 'religion'));
  }
  return out;
};
