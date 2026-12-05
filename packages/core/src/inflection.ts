/**
 * Two-way inflection for Polish first names and surnames.
 *
 * A paradigm is a lemma ending plus the list of endings that replace it in inflected forms.
 * Generation: lemma = stem + lemmaEnding, forms = stem + each ending.
 * Lemmatisation: for every paradigm ending that the form ends with, stem + lemmaEnding is a candidate.
 * Candidates are checked against dictionaries by the caller, so the rules may over-generate.
 */

export type Gender = 'm' | 'f';

export interface Paradigm {
  id: string;
  lemmaEnding: string;
  endings: string[];
  /** Genders the paradigm applies to. */
  genders: Gender[];
  /** Adjectival paradigms (Kowalski, Kowalska) have no vocative and different plural. */
  adjectival: boolean;
}

/** Locative/dative singular of masculine nouns ending in a consonant (cluster). */
const MASC_LOC: Record<string, string> = {
  r: 'rze',
  t: 'cie',
  d: 'dzie',
  n: 'nie',
  s: 'sie',
  z: 'zie',
  ł: 'le',
  w: 'wie',
  m: 'mie',
  b: 'bie',
  p: 'pie',
  f: 'fie',
  st: 'ście',
  zd: 'ździe',
  sł: 'śle',
  sn: 'śnie',
  k: 'ku',
  g: 'gu',
  ch: 'chu',
  h: 'hu',
  j: 'ju',
  l: 'lu',
  c: 'cu',
  cz: 'czu',
  sz: 'szu',
  rz: 'rzu',
  ż: 'żu',
  dz: 'dzu',
  dż: 'dżu',
  x: 'ksie',
};

/** Dative/locative singular of nouns ending in -a, by the consonant before -a. */
const A_DAT: Record<string, string> = {
  k: 'ce',
  g: 'dze',
  ch: 'sze',
  r: 'rze',
  t: 'cie',
  d: 'dzie',
  n: 'nie',
  s: 'sie',
  z: 'zie',
  ł: 'le',
  w: 'wie',
  m: 'mie',
  b: 'bie',
  p: 'pie',
  f: 'fie',
  st: 'ście',
  sł: 'śle',
  zd: 'ździe',
  sn: 'śnie',
  l: 'li',
  j: 'ji',
  i: 'ii',
  c: 'cy',
  cz: 'czy',
  sz: 'szy',
  rz: 'rzy',
  ż: 'ży',
  dz: 'dzy',
  h: 'sze',
};

/** Genitive singular of nouns ending in -a. */
function aGen(c: string): string {
  if (c === 'k' || c === 'g' || c === 'l' || c === 'j' || c === 'i') return c + 'i';
  return c + 'y';
}

function mascConsonant(c: string): string[] {
  const velar = c === 'k' || c === 'g';
  return [
    c,
    c + 'a',
    c + 'owi',
    c + (velar ? 'iem' : 'em'),
    MASC_LOC[c] ?? c + 'u',
    c + 'owie',
    c + 'ów',
    c + 'om',
    c + 'ami',
    c + 'ach',
  ];
}

function aNoun(c: string): string[] {
  return [
    c + 'a',
    aGen(c),
    A_DAT[c] ?? c + 'e',
    c + 'ę',
    c + 'ą',
    c + 'o',
    c + 'owie',
    c + 'ów',
    c + 'om',
    c + 'ami',
    c + 'ach',
  ];
}

function softMasc(lemmaEnding: string, stem: string): string[] {
  return [
    lemmaEnding,
    stem + 'a',
    stem + 'owi',
    stem + 'em',
    stem + 'u',
    stem + 'owie',
    stem + 'ów',
    stem + 'om',
    stem + 'ami',
    stem + 'ach',
  ];
}

function mobileE(lemmaEnding: string, c: string): string[] {
  // Marek → Marka, Paweł → Pawła, Wróbel → Wróbla, Stec → Steca (no drop) is covered by mascConsonant.
  const forms = mascConsonant(c);
  forms[0] = lemmaEnding;
  return forms;
}

function buildParadigms(): Paradigm[] {
  const list: Paradigm[] = [];
  // Adjectival masculine and feminine.
  list.push(
    {
      id: 'adj-ski',
      lemmaEnding: 'ski',
      endings: ['ski', 'skiego', 'skiemu', 'skim', 'scy', 'skich', 'skimi'],
      genders: ['m'],
      adjectival: true,
    },
    {
      id: 'adj-cki',
      lemmaEnding: 'cki',
      endings: ['cki', 'ckiego', 'ckiemu', 'ckim', 'ccy', 'ckich', 'ckimi'],
      genders: ['m'],
      adjectival: true,
    },
    {
      id: 'adj-dzki',
      lemmaEnding: 'dzki',
      endings: ['dzki', 'dzkiego', 'dzkiemu', 'dzkim', 'dzcy', 'dzkich', 'dzkimi'],
      genders: ['m'],
      adjectival: true,
    },
    {
      id: 'adj-y',
      lemmaEnding: 'y',
      endings: ['y', 'ego', 'emu', 'ym', 'ych', 'ymi'],
      genders: ['m'],
      adjectival: true,
    },
    {
      id: 'adj-i',
      lemmaEnding: 'i',
      endings: ['i', 'iego', 'iemu', 'im', 'ich', 'imi'],
      genders: ['m'],
      adjectival: true,
    },
    { id: 'adj-f', lemmaEnding: 'a', endings: ['a', 'ej', 'ą'], genders: ['f'], adjectival: true },
    {
      id: 'adj-f-ska',
      lemmaEnding: 'ska',
      endings: ['ska', 'skiej', 'ską'],
      genders: ['f'],
      adjectival: true,
    },
    {
      id: 'adj-f-cka',
      lemmaEnding: 'cka',
      endings: ['cka', 'ckiej', 'cką'],
      genders: ['f'],
      adjectival: true,
    },
    {
      id: 'adj-f-dzka',
      lemmaEnding: 'dzka',
      endings: ['dzka', 'dzkiej', 'dzką'],
      genders: ['f'],
      adjectival: true,
    },
  );
  // Masculine consonant stems.
  for (const c of Object.keys(MASC_LOC)) {
    list.push({
      id: 'm-' + c,
      lemmaEnding: c,
      endings: mascConsonant(c),
      genders: ['m'],
      adjectival: false,
    });
  }
  // Mobile e.
  list.push(
    {
      id: 'm-ek',
      lemmaEnding: 'ek',
      endings: mobileE('ek', 'k'),
      genders: ['m'],
      adjectival: false,
    },
    {
      id: 'm-ec',
      lemmaEnding: 'ec',
      endings: mobileE('ec', 'c'),
      genders: ['m'],
      adjectival: false,
    },
    {
      id: 'm-eł',
      lemmaEnding: 'eł',
      endings: mobileE('eł', 'ł'),
      genders: ['m'],
      adjectival: false,
    },
    {
      id: 'm-el',
      lemmaEnding: 'el',
      endings: mobileE('el', 'l'),
      genders: ['m'],
      adjectival: false,
    },
    {
      id: 'm-ier',
      lemmaEnding: 'ier',
      endings: mobileE('ier', 'r'),
      genders: ['m'],
      adjectival: false,
    },
  );
  list.push({
    id: 'm-ieł',
    lemmaEnding: 'ieł',
    endings: mobileE('ieł', 'ł'),
    genders: ['m'],
    adjectival: false,
  });
  // ó → o in oblique cases: Mróz → Mroza, Kozioł → Kozła is covered above, Wójcik keeps ó.
  for (const c of [
    'z',
    'r',
    'd',
    'g',
    'ł',
    'b',
    'w',
    'j',
    'l',
    's',
    't',
    'n',
    'm',
    'p',
    'ż',
    'rz',
    'sz',
    'k',
  ]) {
    const forms = mascConsonant(c).map((e) => 'o' + e);
    forms[0] = 'ó' + c;
    list.push({
      id: 'm-ó' + c,
      lemmaEnding: 'ó' + c,
      endings: forms,
      genders: ['m'],
      adjectival: false,
    });
  }
  // Soft stems written with an acute accent at the end of the word.
  const soft: Record<string, string> = { ń: 'ni', ś: 'si', ć: 'ci', ź: 'zi', dź: 'dzi' };
  for (const [end, stem] of Object.entries(soft)) {
    list.push({
      id: 'm-' + end,
      lemmaEnding: end,
      endings: softMasc(end, stem),
      genders: ['m'],
      adjectival: false,
    });
  }
  list.push(
    {
      id: 'm-ień',
      lemmaEnding: 'ień',
      endings: softMasc('ień', 'ni'),
      genders: ['m'],
      adjectival: false,
    },
    {
      id: 'm-ieś',
      lemmaEnding: 'ieś',
      endings: softMasc('ieś', 'si'),
      genders: ['m'],
      adjectival: false,
    },
    {
      id: 'm-ieć',
      lemmaEnding: 'ieć',
      endings: softMasc('ieć', 'ci'),
      genders: ['m'],
      adjectival: false,
    },
  );
  // Nouns in -a (both genders: Anna, Kuba, Zaręba).
  for (const c of Object.keys(A_DAT)) {
    list.push({
      id: 'a-' + c,
      lemmaEnding: c + 'a',
      endings: aNoun(c),
      genders: ['m', 'f'],
      adjectival: false,
    });
  }
  // -ja after a vowel: Maja → Mai.
  for (const v of ['a', 'e', 'o', 'u']) {
    list.push({
      id: 'a-' + v + 'ja',
      lemmaEnding: v + 'ja',
      endings: [v + 'ja', v + 'i', v + 'ję', v + 'ją', v + 'jo'],
      genders: ['m', 'f'],
      adjectival: false,
    });
  }
  // Masculine -o (Kościuszko, Mieszko) declines like -a in the singular.
  list.push({
    id: 'm-ko',
    lemmaEnding: 'ko',
    endings: ['ko', 'ki', 'ce', 'kę', 'ką', 'kowie', 'ków', 'kom', 'kami', 'kach'],
    genders: ['m'],
    adjectival: false,
  });
  return list;
}

export const PARADIGMS: readonly Paradigm[] = buildParadigms();

const CLUSTERS = new Set(['st', 'zd', 'sł', 'sn', 'ch', 'cz', 'sz', 'rz', 'dz', 'dż']);

/** Index paradigm endings by their last character for faster lemmatisation. */
const BY_LAST = new Map<string, Array<{ paradigm: Paradigm; ending: string }>>();
for (const p of PARADIGMS) {
  for (const e of new Set(p.endings)) {
    const last = e.slice(-1);
    let arr = BY_LAST.get(last);
    if (!arr) BY_LAST.set(last, (arr = []));
    arr.push({ paradigm: p, ending: e });
  }
}

export interface LemmaCandidate {
  lemma: string;
  paradigm: Paradigm;
}

/**
 * Candidate lemmas for a surface form. Case of the stem is preserved, endings are matched
 * case-insensitively so that "KOWALSKIEGO" also yields "KOWALSKI".
 */
export function lemmaCandidates(form: string): LemmaCandidate[] {
  const lower = form.toLowerCase();
  const isUpper = form === form.toUpperCase() && form !== lower;
  const out: LemmaCandidate[] = [];
  const seen = new Set<string>();
  const list = BY_LAST.get(lower.slice(-1)) ?? [];
  for (const { paradigm, ending } of list) {
    if (!lower.endsWith(ending)) continue;
    const stem = form.slice(0, form.length - ending.length);
    if (stem.length < 1) continue;
    const lemmaEnding = isUpper ? paradigm.lemmaEnding.toUpperCase() : paradigm.lemmaEnding;
    const lemma = stem + lemmaEnding;
    const k = lemma + '|' + paradigm.id;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ lemma, paradigm });
  }
  return out;
}

/** Paradigms whose lemma ending matches the lemma, longest ending first. */
export function paradigmsFor(lemma: string, gender?: Gender): Paradigm[] {
  const lower = lemma.toLowerCase();
  return PARADIGMS.filter(
    (p) =>
      lower.endsWith(p.lemmaEnding) &&
      lower.length > p.lemmaEnding.length &&
      (!gender || p.genders.includes(gender)),
  ).sort((a, b) => b.lemmaEnding.length - a.lemmaEnding.length);
}

export interface GenerateOptions {
  gender: Gender;
  /** Surnames get plural forms (Nowakowie, Kowalscy); first names do not. */
  surname: boolean;
}

/**
 * All inflected forms of a lemma. Feminine consonant-final names are indeclinable (Nowak for a woman).
 * The result always contains the lemma itself.
 */
export function generateForms(lemma: string, opts: GenerateOptions): string[] {
  const forms = new Set<string>([lemma]);
  const lower = lemma.toLowerCase();
  const isUpper = lemma === lemma.toUpperCase() && lemma !== lower;
  if (opts.gender === 'f' && !/a$/.test(lower)) return [...forms];
  let candidates = paradigmsFor(lemma, opts.gender);
  if (opts.gender === 'f') {
    // Feminine -ska/-cka/-dzka and adjectives in -a (Konieczna, Nowakowa) are adjectival; others are nouns.
    const adjective = /(ska|cka|dzka|owa|ewa|na|ła|wa)$/.test(lower);
    const longAdj = /(ska|cka|dzka)$/.test(lower);
    candidates = candidates.filter((p) => {
      if (longAdj) return p.adjectival && p.id !== 'adj-f';
      if (p.adjectival) return adjective && opts.surname;
      return true;
    });
  } else {
    const adjective = /(ski|cki|dzki)$/.test(lower);
    if (adjective)
      candidates = candidates.filter((p) => p.adjectival && p.id !== 'adj-i' && p.id !== 'adj-y');
    else if (/[yi]$/.test(lower)) candidates = candidates.filter((p) => p.adjectival);
  }
  // A consonant cluster (sz, rz, st…) wins over its last letter; mobile-e variants (ek/k) are both kept.
  const clusters = candidates.filter((p) => CLUSTERS.has(p.lemmaEnding.replace(/a$/, '')));
  if (clusters.length) {
    candidates = candidates.filter(
      (p) =>
        !clusters.some(
          (c) =>
            c !== p &&
            c.lemmaEnding.length > p.lemmaEnding.length &&
            c.lemmaEnding.endsWith(p.lemmaEnding) &&
            c.adjectival === p.adjectival,
        ),
    );
  }
  for (const p of candidates) {
    const stem = lemma.slice(0, lemma.length - p.lemmaEnding.length);
    for (let e of p.endings) {
      if (
        !opts.surname &&
        /(owie|ów|om|ami|ach|scy|ccy|dzcy|ych|ymi|ich|imi)$/.test(e) &&
        !p.adjectival
      )
        continue;
      if (!opts.surname && p.adjectival && /(scy|ccy|dzcy|ich|imi|ych|ymi)$/.test(e)) continue;
      if (isUpper) e = e.toUpperCase();
      forms.add(stem + e);
    }
  }
  return [...forms];
}

/** Lower-cased key for grouping forms of the same name. */
export function nameKey(lemma: string): string {
  return lemma.toLocaleLowerCase('pl');
}
