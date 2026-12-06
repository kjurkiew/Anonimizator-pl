export interface Token {
  text: string;
  start: number;
  end: number;
  /** First character is an upper-case letter. */
  upper: boolean;
  /** Token begins a sentence (after . ! ? or a line start), unless the previous token is a known abbreviation. */
  sentenceStart: boolean;
  isWord: boolean;
}

/** Abbreviations after which a full stop does not end the sentence. Lower-case, without the dot. */
export const ABBREVIATIONS = new Set([
  'ul',
  'al',
  'pl',
  'os',
  'sygn',
  'art',
  'ust',
  'pkt',
  'lit',
  'par',
  'r',
  'pr',
  'adw',
  'apl',
  'rad',
  's',
  'c',
  'dr',
  'hab',
  'prof',
  'inż',
  'mgr',
  'lek',
  'płk',
  'mjr',
  'kpt',
  'por',
  'ppor',
  'gen',
  'ks',
  'bp',
  'abp',
  'nr',
  'tel',
  'tj',
  'tzn',
  'np',
  'm',
  'lok',
  'godz',
  'min',
  'zł',
  'gr',
  'tys',
  'mln',
  'mld',
  'ewid',
  'ark',
  'obr',
  'ok',
  'wg',
  'zob',
  'por',
  'tzw',
  'jw',
  'itd',
  'itp',
  'in',
  'im',
  'św',
  'ww',
  'zam',
  'ur',
  'zm',
  'k',
  'z',
  'o',
  'sp',
  'oo',
  'sa',
  'kc',
  'kpc',
  'kk',
  'kpk',
  'kp',
  'kro',
  'dz',
  'u',
  'poz',
  'ds',
  'sa',
  'sr',
  'so',
  'sn',
  'nsa',
  'wsa',
  'gm',
  'pow',
  'woj',
  'kw',
  'reg',
  'j',
  'ob',
  'jr',
  'sen',
  'p',
  'pn',
  'ppkt',
  'zd',
  'zdj',
  'red',
  'wyd',
  'jun',
]);

const TOKEN_RE = /[\p{L}\p{N}]+(?:['-][\p{L}\p{N}]+)*|[^\s\p{L}\p{N}]/gu;

export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let m: RegExpExecArray | null;
  TOKEN_RE.lastIndex = 0;
  while ((m = TOKEN_RE.exec(text))) {
    const t = m[0];
    const isWord = /[\p{L}\p{N}]/u.test(t[0]!);
    tokens.push({
      text: t,
      start: m.index,
      end: m.index + t.length,
      upper: /^\p{Lu}/u.test(t),
      sentenceStart: false,
      isWord,
    });
  }
  // Sentence starts.
  let expectStart = true;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]!;
    if (tok.isWord) {
      if (expectStart) tok.sentenceStart = true;
      // A newline between the previous token and this one also starts a sentence.
      const prev = tokens[i - 1];
      if (prev && /\n/.test(text.slice(prev.end, tok.start))) tok.sentenceStart = true;
      expectStart = false;
    } else if (
      tok.text === '.' ||
      tok.text === '!' ||
      tok.text === '?' ||
      tok.text === '…' ||
      tok.text === ':'
    ) {
      const prev = tokens[i - 1];
      if (tok.text === '.' && prev?.isWord) {
        const lower = prev.text.toLowerCase();
        // Abbreviations and single letters (initials) do not end a sentence.
        if (ABBREVIATIONS.has(lower) || /^\p{L}$/u.test(prev.text)) continue;
      }
      if (tok.text === ':') continue;
      expectStart = true;
    }
  }
  return tokens;
}
