import type { NameAnalysis } from '../lexicon';
import type { Token } from '../tokenize';
import type { Detector, RawSpan } from './context';

/** Words that introduce a person. Lower-case. */
export const PERSON_TRIGGERS = new Set(
  `pan pani panu panią pana panem panie państwo państwa państwu
  powód powódka powoda powódki powodowi powódce powodem
  pozwany pozwana pozwanego pozwanej pozwanemu pozwanym pozwaną
  świadek świadka świadkiem świadkowi świadkowie
  oskarżony oskarżona oskarżonego oskarżonej oskarżonemu oskarżonym oskarżoną
  podejrzany podejrzana podejrzanego podejrzanej pokrzywdzony pokrzywdzona pokrzywdzonego pokrzywdzonej
  wnioskodawca wnioskodawczyni wnioskodawcy uczestnik uczestniczka uczestnika uczestniczki
  dłużnik dłużniczka dłużnika dłużniczki wierzyciel wierzyciela spadkodawca spadkodawcy spadkobierca
  najemca najemcy wynajmujący wynajmującego pożyczkodawca pożyczkobiorca zleceniodawca zleceniobiorca
  pracownik pracownika pracownica pracownicy kupujący kupującego sprzedający sprzedającego darczyńca obdarowany
  małżonek małżonka małżonkiem syn syna córka córki ojciec ojca matka matki brat brata siostra siostry
  mąż męża żona żony dziadek babcia wnuk wnuczka kuzyn kuzynka sąsiad sąsiadka
  adw adwokat adwokata r.pr radca radcy mec mecenas mecenasa apl aplikant notariusz notariusza komornik komornika
  sędzia sędziego ssr sso ssa ssn referendarz prokurator prokuratora protokolant ławnik
  dr hab prof inż mgr lek ks
  podpisany podpisana niżej imię imienia nazwisko nazwiskiem zam zamieszkały zamieszkała`
    .split(/\s+/)
    .filter(Boolean),
);

function isInitial(tokens: Token[], i: number): boolean {
  const t = tokens[i];
  const dot = tokens[i + 1];
  return !!t && !!dot && /^\p{Lu}$/u.test(t.text) && dot.text === '.' && dot.start === t.end;
}

function prevWord(tokens: Token[], i: number): { tok: Token; index: number } | undefined {
  for (let j = i - 1; j >= 0 && j >= i - 3; j--) {
    const t = tokens[j]!;
    if (t.isWord) return { tok: t, index: j };
    if (t.text !== '.' && t.text !== ',') return undefined;
  }
  return undefined;
}

function hasTriggerBefore(tokens: Token[], i: number, text: string): boolean {
  const p = prevWord(tokens, i);
  if (!p) return false;
  const lower = p.tok.text.toLocaleLowerCase('pl');
  if (PERSON_TRIGGERS.has(lower)) return true;
  // "r.pr." and similar abbreviations split into tokens.
  const b = text.slice(Math.max(0, tokens[i]!.start - 8), tokens[i]!.start).toLocaleLowerCase('pl');
  return /(r\.\s?pr\.|adw\.|mec\.|apl\.|dr\.?|prof\.|inż\.|mgr\.?)\s*$/.test(b);
}

function isCap(t: Token | undefined): boolean {
  return !!t && t.isWord && t.upper && /^\p{Lu}[\p{L}'-]+$/u.test(t.text);
}

/** Next token that is a word directly after `i` (only whitespace between). */
function nextAdjacent(tokens: Token[], i: number, text: string): Token | undefined {
  const t = tokens[i + 1];
  if (!t || !t.isWord) return undefined;
  const gap = text.slice(tokens[i]!.end, t.start);
  return /^[ \t]{1,2}$/.test(gap) ? t : undefined;
}

export const detectPersons: Detector = ({ text, tokens, lexicon }) => {
  const out: RawSpan[] = [];
  const used = new Set<number>();
  const an = (t: Token): NameAnalysis =>
    isCap(t) || /^\p{Lu}{2,}$/u.test(t.text) ? lexicon.analyze(t.text) : {};

  for (let i = 0; i < tokens.length; i++) {
    if (used.has(i)) continue;
    const t = tokens[i]!;
    if (!t.isWord) continue;

    // Initial + surname: J. Kowalski, J. K. Nowak
    if (isInitial(tokens, i)) {
      let j = i + 2;
      if (isInitial(tokens, j)) j += 2;
      const s = tokens[j];
      if (s && isCap(s) && /^\s{0,2}$/.test(text.slice(tokens[j - 1]!.end, s.start))) {
        const a = an(s);
        const isAfterSt = /(św|ul|al|pl|im)\.\s*$/i.test(
          text.slice(Math.max(0, t.start - 4), t.start),
        );
        if ((a.surname || (!lexicon.isNonName(s.text) && !a.first)) && !isAfterSt) {
          const surname = a.surname?.lemma ?? s.text;
          out.push({
            start: t.start,
            end: s.end,
            type: 'PERSON',
            confidence: a.surname?.known ? 0.93 : 0.82,
            source: 'initial-surname',
            person: { surname, gender: a.surname?.gender },
          });
          for (let k = i; k <= j; k++) used.add(k);
          i = j;
          continue;
        }
      }
    }

    if (!isCap(t) && !/^\p{Lu}{2,}$/u.test(t.text)) continue;
    const a = an(t);
    const afterSaint = /(św|im|ul|al|pl|os)\.\s*$/i.test(
      text.slice(Math.max(0, t.start - 5), t.start),
    );

    // First name (+ second first name) + surname.
    if (a.first && !afterSaint) {
      let j = i;
      let second: Token | undefined;
      const n1 = nextAdjacent(tokens, j, text);
      if (n1 && isCap(n1) && an(n1).first && !an(n1).surname) {
        const n2 = nextAdjacent(tokens, j + 1, text);
        if (n2 && isCap(n2) && !lexicon.isNonName(n2.text)) {
          second = n1;
          j = j + 1;
        }
      }
      const s = nextAdjacent(tokens, j, text);
      if (s && (isCap(s) || /^\p{Lu}{2,}$/u.test(s.text)) && !lexicon.isNonName(s.text)) {
        const sa = an(s);
        // A surname that is also a first name (Jan Marek) is accepted; a city is accepted only as a surname.
        const surname = sa.surname?.lemma ?? s.text;
        out.push({
          start: t.start,
          end: s.end,
          type: 'PERSON',
          confidence: sa.surname?.known ? 0.97 : 0.9,
          source: second ? 'first-first-surname' : 'first-surname',
          person: { first: a.first.lemma, surname, gender: a.first.gender },
        });
        for (let k = i; k <= j + 1; k++) used.add(k);
        i = j + 1;
        continue;
      }
      // Surname + first name (lists, signatures): handled in the surname branch below via lookahead.
      const p = prevWord(tokens, i);
      if (p && used.has(p.index)) continue;
      // First name alone.
      const trig = hasTriggerBefore(tokens, i, text);
      if (!a.surname) {
        out.push({
          start: t.start,
          end: t.end,
          type: 'PERSON',
          confidence: trig ? 0.85 : t.sentenceStart ? 0.6 : 0.7,
          source: 'first-name',
          person: { first: a.first.lemma, gender: a.first.gender },
        });
        used.add(i);
        continue;
      }
    }

    // Surname.
    if (a.surname) {
      const n = nextAdjacent(tokens, i, text);
      const na = n && isCap(n) ? an(n) : undefined;
      if (n && na?.first && !na.surname) {
        out.push({
          start: t.start,
          end: n.end,
          type: 'PERSON',
          confidence: 0.88,
          source: 'surname-first',
          person: { first: na.first.lemma, surname: a.surname.lemma, gender: na.first.gender },
        });
        used.add(i);
        used.add(i + 1);
        i++;
        continue;
      }
      const trig = hasTriggerBefore(tokens, i, text);
      let conf: number;
      if (trig) conf = 0.9;
      else if (a.surname.commonWord) conf = 0;
      else if (!a.surname.known) conf = t.sentenceStart ? 0.5 : 0.72;
      else conf = t.sentenceStart ? 0.65 : 0.85;
      if (conf > 0) {
        out.push({
          start: t.start,
          end: t.end,
          type: 'PERSON',
          confidence: conf,
          source: trig ? 'trigger-surname' : 'surname',
          person: { surname: a.surname.lemma, gender: a.surname.gender },
        });
        used.add(i);
      }
      continue;
    }

    // Unknown capitalised word after a trigger: "świadek Zdzisław Brzęczyszczykiewicz" without dictionary hits.
    if (!t.sentenceStart || hasTriggerBefore(tokens, i, text)) {
      if (hasTriggerBefore(tokens, i, text) && !lexicon.isNonName(t.text) && t.text.length >= 3) {
        const n = nextAdjacent(tokens, i, text);
        const two = n && isCap(n) && !lexicon.isNonName(n.text);
        out.push({
          start: t.start,
          end: two ? n.end : t.end,
          type: 'PERSON',
          confidence: two ? 0.8 : 0.7,
          source: 'trigger-unknown',
          person: { first: two ? t.text : undefined, surname: two ? n.text : t.text },
        });
        used.add(i);
        if (two) {
          used.add(i + 1);
          i++;
        }
      }
    }
  }
  return out;
};
