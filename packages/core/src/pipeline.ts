import { AhoCorasick } from './aho';
import { scanDocument } from './confidential';
import { DETECTORS, type RawSpan } from './detectors';
import { generateForms, type Gender } from './inflection';
import { Lexicon, titleCase } from './lexicon';
import { normalize, toOriginal } from './normalize';
import { resolveOverlaps } from './resolve';
import { tokenize } from './tokenize';
import {
  amountsHidden,
  CATEGORY_OF,
  DEFAULT_OPTIONS,
  TAG_OF,
  type BatchResult,
  type Decision,
  type DocumentModel,
  type DocumentResult,
  type Entity,
  type EntityType,
  type Leak,
  type Options,
  type PiiMap,
  type Profile,
  type Replacement,
  type Report,
  type SegmentResult,
  type Span,
} from './types';

const NUMERIC: ReadonlySet<EntityType> = new Set([
  'PESEL',
  'NIP',
  'REGON',
  'KRS',
  'IBAN',
  'CARD',
  'PHONE',
  'ID_CARD',
  'PASSPORT',
  'DRIVING_LICENSE',
  'DOCUMENT',
  'FOREIGN_ID',
  'FARMER_ID',
]);

interface WorkSpan extends Span {
  docIndex: number;
  segIndex: number;
  person?: RawSpan['person'];
  forms?: string[];
}

/**
 * Forms that are only meaningful next to their trigger ("dz. nr 15", "ark. mapy 3"). Searching
 * for them elsewhere would hit any "15" in the text, so they are neither propagated nor gated.
 */
function contextOnly(form: string): boolean {
  return /^\d{1,4}$/.test(form.trim());
}

/** Id of the virtual segment that carries the file name through detection and propagation. */
export const NAME_SEGMENT = '\u0000name';

/** The file name without extension, with separators as spaces (same length, same offsets). */
function nameText(name: string): string {
  return stem(name).replace(/[_.+-]/g, ' ');
}

/** Removes diacritics without changing the length: "Nowa Wieś" → "Nowa Wies". */
export function fold(s: string): string {
  let out = '';
  for (const ch of s) {
    const f = ch === 'ł' ? 'l' : ch === 'Ł' ? 'L' : ch.normalize('NFD').replace(/\p{M}/gu, '');
    out += f.length === ch.length ? f : ch;
  }
  return out;
}

function lc(s: string): string {
  return s.toLocaleLowerCase('pl');
}

function compactId(s: string): string {
  return s.replace(/[\s-]/g, '').toUpperCase();
}

/** Builds a regex that matches the digits/letters of an identifier with any spacing or dashes between them. */
function looseIdRegex(value: string): RegExp {
  const chars = compactId(value).replace(/^PL(?=\d{26}$)/, '');
  const body = [...chars].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s-]?');
  return new RegExp(`(?<![\\dA-Za-z])(?:PL[\\s]?)?${body}(?![\\dA-Za-z])`, 'g');
}

/** Markers in output text: [OSOBA_1], [DATA_2 2024], the black bar. */
const MARKER_RE = /\[[A-ZĄĆĘŁŃÓŚŹŻ]+(?:_[A-ZĄĆĘŁŃÓŚŹŻ]+)*_\d+(?:\s(?:19|20)\d{2})?\]|█+/g;

export class Engine {
  /** Gate of the last run, for checking a fragment the user copies. */
  private lastGate: ((doc: DocumentResult) => Leak[]) | undefined;

  constructor(readonly lexicon: Lexicon) {}

  /**
   * Checks a fragment of the output (e.g. a selection the user copies) against all entities of the
   * last run. Markers are masked first, so "[OSOBA_1]" does not count. Paragraph is always 1.
   */
  checkFragment(text: string): Leak[] {
    if (!this.lastGate) return [];
    const masked = text.replace(MARKER_RE, (m) => ' '.repeat(m.length));
    return this.lastGate({
      name: '',
      outputName: '',
      segments: [{ id: 'fragment', original: masked, output: masked, spans: [], replacements: [] }],
      leaks: [],
      warnings: [],
      confidential: [],
    }).map((l) => ({ ...l, text: text.slice(l.start, l.end) }));
  }

  /** Detects spans in one piece of text. Offsets refer to the original text. */
  detect(text: string, profile: Profile = 'standard', lead?: string): Span[] {
    return this.detectRaw(text, profile, lead).map((r) => this.toSpan(text, r));
  }

  private toSpan(original: string, r: RawSpan): Span {
    return {
      start: r.start,
      end: r.end,
      type: r.type,
      confidence: r.confidence,
      source: r.source,
      text: original.slice(r.start, r.end),
      key: r.key,
    };
  }

  /** Raw detection with offsets mapped back to the original text, overlaps resolved. */
  detectRaw(original: string, profile: Profile, lead?: string): RawSpan[] {
    if (!original.trim()) return [];
    const n = normalize(original);
    const tokens = tokenize(n.text);
    const ctx = {
      text: n.text,
      tokens,
      lexicon: this.lexicon,
      profile,
      lead: lead ? normalize(lead).text : undefined,
    };
    const raw: RawSpan[] = [];
    for (const det of Object.values(DETECTORS)) raw.push(...det(ctx));
    const resolved = resolveOverlaps(raw.filter((s) => s.confidence > 0));
    return resolved.map((s) => {
      const [start, end] = toOriginal(n, s.start, s.end);
      return { ...s, start, end };
    });
  }

  /**
   * Runs the full pipeline over a batch of documents: detection, decisions, entity linking,
   * propagation, replacement, residual gate and report.
   */
  run(
    input: DocumentModel[],
    opts: Partial<Options> = {},
    decisions: Decision[] = [],
  ): BatchResult {
    const options: Options = { ...DEFAULT_OPTIONS, ...opts };
    // The file name goes through the pipeline as one more segment, so it shares tags and the gate.
    const withName = options.fileName === 'replace';
    const docs: DocumentModel[] = withName
      ? input.map((d) => ({
          ...d,
          segments: [...d.segments, { id: NAME_SEGMENT, text: nameText(d.name) }],
        }))
      : input;
    const ignored = new Set(
      decisions.filter((d) => d.kind === 'ignore').map((d) => lc(d.text.trim())),
    );

    // 1. Detection.
    let spans: WorkSpan[] = [];
    docs.forEach((doc, docIndex) => {
      doc.segments.forEach((seg, segIndex) => {
        // The two previous segments give left context to table cells: the label sits in the cell before.
        const lead =
          seg.id === NAME_SEGMENT
            ? undefined
            : doc.segments
                .slice(Math.max(0, segIndex - 2), segIndex)
                .map((p) => p.text)
                .join('\n');
        for (const r of this.detectRaw(seg.text, options.profile, lead)) {
          spans.push({
            ...this.toSpan(seg.text, r),
            docIndex,
            segIndex,
            person: r.person,
            forms: r.forms,
          });
        }
      });
    });

    // 2. "Hide everywhere" decisions add spans, with inflected forms of persons and cities.
    for (const d of decisions) {
      if (d.kind !== 'hide' || !d.text.trim()) continue;
      const { forms, key } = this.userForms(d.text.trim(), d.type);
      spans.push(...this.findAll(docs, forms, d.type, 0.99, 'user').map((s) => ({ ...s, key })));
    }

    spans = spans.filter((s) => !ignored.has(lc(s.text.trim())));

    // 3. Entity keys.
    this.assignKeys(spans);

    // 4. Propagation of all forms across the batch.
    spans = this.propagate(docs, spans, ignored);

    // 5. Resolve overlaps per segment once more (user spans win).
    spans = this.resolvePerSegment(spans);

    // 6. Entities.
    const retype = new Map<string, EntityType>();
    const toggles = new Map<string, boolean>();
    for (const d of decisions) {
      if (d.kind === 'retype') retype.set(d.key, d.type);
      if (d.kind === 'toggle') toggles.set(d.key, d.enabled);
    }
    const entities = this.buildEntities(spans, options, retype, toggles);
    const byKey = new Map(entities.map((e) => [e.key, e]));
    for (const s of spans) {
      const e = byKey.get(s.key!);
      if (e) s.type = e.type;
    }

    // 7. Replacement.
    const documents: DocumentResult[] = docs.map((doc, docIndex) => {
      const segments: SegmentResult[] = doc.segments.map((seg, segIndex) => {
        const segSpans = spans
          .filter((s) => s.docIndex === docIndex && s.segIndex === segIndex)
          .sort((a, b) => a.start - b.start);
        const replacements: Replacement[] = [];
        for (const s of segSpans) {
          const e = byKey.get(s.key!);
          if (!e || !e.enabled) continue;
          replacements.push({
            start: s.start,
            end: s.end,
            key: e.key,
            text: this.marker(e, s, options),
          });
        }
        return {
          id: seg.id,
          original: seg.text,
          output: applyReplacements(seg.text, replacements),
          spans: segSpans.map(stripWork),
          replacements,
        };
      });
      return {
        name: doc.name,
        outputName: stem(doc.name),
        segments,
        leaks: [],
        warnings: doc.warnings,
        confidential: options.warnConfidential
          ? scanDocument(doc.name, input[docIndex]!.segments)
          : [],
      };
    });

    // 8. Residual gate, then the file name: tags without brackets, or a neutral name.
    const gate = this.buildGate(entities, spans);
    this.lastGate = gate;
    documents.forEach((d, i) => {
      d.leaks = gate(d);
      if (!withName) {
        if (options.fileName === 'neutral') d.outputName = `dokument-${i + 1}`;
        return;
      }
      const named = d.segments.pop()!;
      const original = stem(d.name);
      d.outputName = applyReplacements(
        original,
        named.replacements.map((r) => ({
          ...r,
          text: byKey.get(r.key)?.tag || TAG_OF[byKey.get(r.key)?.type ?? 'TERM'],
        })),
      );
      for (const l of d.leaks) if (l.segmentId === NAME_SEGMENT) l.paragraph = 0;
    });

    const report = buildReport(spans, byKey);
    report.confidential = documents.reduce((n, d) => n + d.confidential.length, 0);
    const result: BatchResult = { documents, entities, report };
    if (options.mode === 'pseudonymize') result.map = buildMap(entities);
    return result;
  }

  /** Forms to look for when the user hides a phrase, and the key of the resulting entity. */
  private userForms(text: string, type: EntityType): { forms: string[]; key: string } {
    const forms = new Set([text]);
    if (type === 'PERSON') {
      const words = text.split(/\s+/);
      const surname = words[words.length - 1]!;
      const first = words.length > 1 ? words[0]! : undefined;
      const gender: Gender = /a$/i.test(first ?? surname) ? 'f' : 'm';
      const surnames = this.surnameForms(surname, gender);
      for (const f of surnames) forms.add(f);
      if (first && words.length === 2) {
        const firsts = generateForms(first, { gender, surname: false });
        // Same case for both parts: "Zbigniewa Kwiatkowskiego", "Zbigniewowi Kwiatkowskiemu".
        for (const a of firsts) for (const b of surnames) forms.add(`${a} ${b}`);
      }
      return { forms: [...forms], key: 'PERSON:user:' + lc(text) };
    }
    if (type === 'CITY') {
      const base = this.lexicon.cityForms.get(lc(text));
      if (base) {
        for (const f of this.lexicon.formsOfCity(base))
          forms.add(
            f.replace(
              /(^|[\s-])(\p{L})/gu,
              (_, p: string, c: string) => p + c.toLocaleUpperCase('pl'),
            ),
          );
        return { forms: [...forms], key: 'CITY:' + lc(base) };
      }
    }
    return { forms: [...forms], key: `${type}:${lc(text.replace(/\s+/g, ' '))}` };
  }

  /** Whole-word, case-insensitive occurrences of literal strings in all documents. */
  private findAll(
    docs: DocumentModel[],
    texts: string[],
    type: EntityType,
    confidence: number,
    source: string,
  ): WorkSpan[] {
    const ac = new AhoCorasick<string>(true);
    for (const t of texts) ac.add(t, t);
    const out: WorkSpan[] = [];
    docs.forEach((doc, docIndex) =>
      doc.segments.forEach((seg, segIndex) => {
        for (const m of ac.search(seg.text)) {
          out.push({
            start: m.start,
            end: m.end,
            type,
            confidence,
            source,
            text: seg.text.slice(m.start, m.end),
            docIndex,
            segIndex,
          });
        }
      }),
    );
    return out;
  }

  private assignKeys(spans: WorkSpan[]): void {
    // Persons: full names first, then link surname-only and first-name-only mentions when unambiguous.
    const fullBySurname = new Map<string, Set<string>>();
    const fullByFirst = new Map<string, Set<string>>();
    for (const s of spans) {
      if (s.type !== 'PERSON' || !s.person?.surname || !s.person.first || s.key) continue;
      const key = `PERSON:${lc(s.person.surname)}|${lc(s.person.first)}`;
      s.key = key;
      add(fullBySurname, lc(s.person.surname), key);
      add(fullByFirst, lc(s.person.first), key);
    }
    for (const s of spans) {
      if (s.type !== 'PERSON' || s.key) continue;
      if (s.person?.surname) {
        const sur = lc(s.person.surname);
        const full = fullBySurname.get(sur);
        s.key = full && full.size === 1 ? [...full][0]! : `PERSON:${sur}`;
      } else if (s.person?.first) {
        const f = lc(s.person.first);
        const full = fullByFirst.get(f);
        s.key = full && full.size === 1 ? [...full][0]! : `PERSON:~${f}`;
      } else {
        s.key = `PERSON:${lc(s.text)}`;
      }
    }
    for (const s of spans) {
      if (s.key) continue;
      if (
        NUMERIC.has(s.type) ||
        s.type === 'VIN' ||
        s.type === 'PLATE' ||
        s.type === 'LAND_REGISTRY' ||
        s.type === 'MAC'
      ) {
        s.key = `${s.type}:${compactId(s.text)
          .replace(/^PL(?=\d{26}$)/, '')
          .replace(/^(\+|00)48/, '')}`;
      } else if (s.type === 'EMAIL') s.key = `EMAIL:${lc(s.text)}`;
      else s.key = `${s.type}:${lc(s.text.replace(/\s+/g, ' ').trim())}`;
    }
  }

  /** Adds spans for every form of every entity, in all documents of the batch. */
  private propagate(docs: DocumentModel[], spans: WorkSpan[], ignored: Set<string>): WorkSpan[] {
    const exact = new AhoCorasick<{ key: string; type: EntityType }>(false);
    const loose: Array<{ re: RegExp; key: string; type: EntityType }> = [];
    const seenPattern = new Set<string>();
    const patterns: Array<[string, string, EntityType]> = [];
    const addPattern = (p: string, key: string, type: EntityType) => {
      if (p.length < 2 || contextOnly(p) || ignored.has(lc(p))) return;
      const k = p + '\u0000' + key;
      if (seenPattern.has(k)) return;
      seenPattern.add(k);
      exact.add(p, { key, type });
      patterns.push([p, key, type]);
    };
    const personForms = new Map<
      string,
      { surname?: string; first?: string; gender?: Gender; firstAlone: boolean }
    >();
    for (const s of spans) {
      if (!s.key) continue;
      if (s.type === 'PERSON') {
        const info = personForms.get(s.key) ?? { firstAlone: false };
        if (s.person?.surname) info.surname ??= s.person.surname;
        if (s.person?.first) info.first ??= s.person.first;
        if (s.person?.gender) info.gender ??= s.person.gender;
        if (s.person?.first && !s.person.surname) info.firstAlone = true;
        personForms.set(s.key, info);
        addPattern(s.text, s.key, s.type);
      } else if (NUMERIC.has(s.type)) {
        if (!loose.some((l) => l.key === s.key))
          loose.push({ re: looseIdRegex(s.text), key: s.key, type: s.type });
      } else {
        addPattern(s.text, s.key, s.type);
        for (const f of s.forms ?? []) addPattern(f, s.key, s.type);
      }
    }
    for (const [key, info] of personForms) {
      if (info.surname && !key.startsWith('PERSON:user:')) {
        const g = info.gender ?? (/a$/.test(info.surname) ? 'f' : 'm');
        const forms = this.surnameForms(info.surname, g);
        for (const f of forms) {
          addPattern(f, key, 'PERSON');
          addPattern(f.toUpperCase(), key, 'PERSON');
        }
      }
      if (info.first && info.firstAlone) {
        for (const f of generateForms(info.first, { gender: info.gender ?? 'm', surname: false }))
          addPattern(f, key, 'PERSON');
      }
    }
    // File names are often written without diacritics: "Nowa_Wies" for "Nowa Wieś".
    const folded = new AhoCorasick<{ key: string; type: EntityType }>(true);
    for (const [text, key, type] of patterns)
      if (text.length >= 3 && fold(text) !== text) folded.add(fold(text), { key, type });
    const extra: WorkSpan[] = [];
    docs.forEach((doc, docIndex) =>
      doc.segments.forEach((seg, segIndex) => {
        const hits =
          seg.id === NAME_SEGMENT
            ? [...exact.search(seg.text), ...folded.search(fold(seg.text))]
            : exact.search(seg.text);
        for (const m of hits) {
          extra.push({
            start: m.start,
            end: m.end,
            type: m.value.type,
            confidence: 0.9,
            source: 'propagation',
            text: seg.text.slice(m.start, m.end),
            key: m.value.key,
            docIndex,
            segIndex,
          });
        }
        for (const l of loose) {
          l.re.lastIndex = 0;
          let mm: RegExpExecArray | null;
          while ((mm = l.re.exec(seg.text))) {
            extra.push({
              start: mm.index,
              end: mm.index + mm[0].length,
              type: l.type,
              confidence: 0.95,
              source: 'propagation',
              text: mm[0],
              key: l.key,
              docIndex,
              segIndex,
            });
          }
        }
      }),
    );
    return [...spans, ...extra.filter((s) => !ignored.has(lc(s.text)))];
  }

  private surnameForms(surname: string, gender: Gender): string[] {
    const parts = surname.split('-');
    if (parts.length > 1) {
      // Double-barrelled: inflect each part independently, combine pairwise with the same case index.
      const lists = parts.map((p) => generateForms(p, { gender, surname: true }));
      const out = new Set<string>([surname]);
      const n = Math.min(...lists.map((l) => l.length));
      for (let i = 0; i < n; i++) out.add(lists.map((l) => l[i]).join('-'));
      // Feminine double surnames often keep the second part unchanged: Kowalskiej-Nowak.
      for (const f of lists[0]!) out.add([f, ...parts.slice(1)].join('-'));
      return [...out];
    }
    const proper = surname === surname.toUpperCase() ? titleCase(surname) : surname;
    return generateForms(proper, { gender, surname: true });
  }

  private resolvePerSegment(spans: WorkSpan[]): WorkSpan[] {
    const groups = new Map<string, WorkSpan[]>();
    for (const s of spans) {
      const k = `${s.docIndex}:${s.segIndex}`;
      let g = groups.get(k);
      if (!g) groups.set(k, (g = []));
      g.push(s);
    }
    const out: WorkSpan[] = [];
    for (const all of groups.values()) {
      // A propagated span never replaces a detected span of the same entity at the same place.
      const detected = all.filter((s) => s.source !== 'propagation');
      const g = all.filter(
        (s) =>
          s.source !== 'propagation' ||
          !detected.some((d) => d.key === s.key && s.start < d.end && d.start < s.end),
      );
      // Detected spans beat propagated ones at equal confidence; user spans beat everything.
      const boosted = g.map((s) => ({
        s,
        c:
          s.source === 'user' ? 2 : s.source === 'propagation' ? s.confidence - 0.01 : s.confidence,
      }));
      const chosen = resolveOverlaps(boosted.map((b) => ({ ...b.s, confidence: b.c, _orig: b.s })));
      out.push(...chosen.map((c) => (c as unknown as { _orig: WorkSpan })._orig));
    }
    return out;
  }

  private buildEntities(
    spans: WorkSpan[],
    options: Options,
    retype: Map<string, EntityType>,
    toggles: Map<string, boolean>,
  ): Entity[] {
    const ordered = [...spans].sort(
      (a, b) => a.docIndex - b.docIndex || a.segIndex - b.segIndex || a.start - b.start,
    );
    const map = new Map<string, Entity & { maxConf: number; detected: boolean; label: string }>();
    for (const s of ordered) {
      const key = s.key!;
      let e = map.get(key);
      if (!e) {
        e = {
          key,
          type: retype.get(key) ?? s.type,
          label: s.text,
          forms: [],
          tag: '',
          occurrences: 0,
          enabled: false,
          maxConf: 0,
          detected: false,
        };
        map.set(key, e);
      }
      e.occurrences++;
      if (!e.forms.includes(s.text)) e.forms.push(s.text);
      if (s.source !== 'propagation') {
        e.detected = true;
        e.maxConf = Math.max(e.maxConf, s.confidence);
        // Prefer the longest detected form as the label (full name over surname).
        if (s.type === 'PERSON' && s.text.length > e.label.length) e.label = s.text;
      }
    }
    const counters = new Map<string, number>();
    const result: Entity[] = [];
    for (const e of map.values()) {
      let enabled = e.maxConf >= options.minConfidence;
      if (e.type === 'CASE_NUMBER' && !(options.replaceCaseNumbers || options.profile === 'strict'))
        enabled = false;
      if (e.type === 'DATE' && options.profile !== 'strict') enabled = false;
      if (e.type === 'AMOUNT' && !amountsHidden(options)) enabled = false;
      if (e.type === 'PARAMETER' && !options.hideParameters) enabled = false;
      if (!e.detected) enabled = false;
      const t = toggles.get(e.key);
      if (t !== undefined) enabled = t;
      e.enabled = enabled;
      if (enabled) {
        const stem = TAG_OF[e.type];
        const n = (counters.get(stem) ?? 0) + 1;
        counters.set(stem, n);
        e.tag = `${stem}_${n}`;
      }
      result.push({
        key: e.key,
        type: e.type,
        label: e.label,
        forms: e.forms,
        tag: e.tag,
        occurrences: e.occurrences,
        enabled: e.enabled,
      });
    }
    return result;
  }

  private marker(e: Entity, s: WorkSpan, options: Options): string {
    switch (options.marker) {
      case 'remove':
        return '';
      case 'bar':
        return '█████';
      case 'initials':
        if (e.type === 'PERSON') {
          return (
            s.text
              .split(/[\s-]+/)
              .filter((w) => /^\p{L}/u.test(w))
              .map((w) => w[0]!.toLocaleUpperCase('pl') + '.')
              .join('') || `[${e.tag}]`
          );
        }
        return `[${e.tag}]`;
      case 'tag':
      default:
        if ((e.type === 'DATE' || e.type === 'BIRTH_DATE') && options.keepYear) {
          const y = /(19|20)\d{2}/.exec(s.text)?.[0];
          if (y) return `[${e.tag} ${y}]`;
        }
        return `[${e.tag}]`;
    }
  }

  /** Returns a function that finds residual originals in a document's output. */
  private buildGate(entities: Entity[], spans: WorkSpan[]): (doc: DocumentResult) => Leak[] {
    const ac = new AhoCorasick<Entity>(false);
    const loose: Array<{ re: RegExp; e: Entity }> = [];
    const persons = new Map<string, { surname?: string; gender?: Gender }>();
    for (const s of spans) {
      if (s.type === 'PERSON' && s.person?.surname && s.key && !persons.has(s.key)) {
        persons.set(s.key, { surname: s.person.surname, gender: s.person.gender });
      }
    }
    for (const e of entities) {
      if (!e.enabled) continue;
      for (const f of e.forms) {
        if (NUMERIC.has(e.type)) loose.push({ re: looseIdRegex(f), e });
        else if (f.length >= 2 && !contextOnly(f)) {
          ac.add(f, e);
          if (e.type === 'PERSON') ac.add(f.toUpperCase(), e);
        }
      }
      if (e.type === 'PERSON') {
        const p = persons.get(e.key);
        if (p?.surname) for (const f of this.surnameForms(p.surname, p.gender ?? 'm')) ac.add(f, e);
      }
      if (e.type === 'EMAIL') for (const f of e.forms) ac.add(lc(f), e);
    }
    return (doc) => {
      const leaks: Leak[] = [];
      doc.segments.forEach((seg, i) => {
        const masked = maskMarkers(seg.output, seg.replacements, seg.original);
        for (const m of ac.search(masked)) {
          leaks.push({
            segmentId: seg.id,
            start: m.start,
            end: m.end,
            text: seg.output.slice(m.start, m.end),
            entityKey: m.value.key,
            tag: m.value.tag,
            paragraph: i + 1,
          });
        }
        for (const l of loose) {
          l.re.lastIndex = 0;
          let mm: RegExpExecArray | null;
          while ((mm = l.re.exec(masked))) {
            leaks.push({
              segmentId: seg.id,
              start: mm.index,
              end: mm.index + mm[0].length,
              text: mm[0],
              entityKey: l.e.key,
              tag: l.e.tag,
              paragraph: i + 1,
            });
          }
        }
      });
      return dedupeLeaks(leaks);
    };
  }
}

/** File name without its extension: "akt.docx" → "akt". */
export function stem(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? name;
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(0, dot) : base;
}

function add(map: Map<string, Set<string>>, k: string, v: string) {
  let s = map.get(k);
  if (!s) map.set(k, (s = new Set()));
  s.add(v);
}

function stripWork(s: WorkSpan): Span {
  return {
    start: s.start,
    end: s.end,
    type: s.type,
    confidence: s.confidence,
    source: s.source,
    text: s.text,
    key: s.key,
  };
}

export function applyReplacements(text: string, reps: Replacement[]): string {
  const sorted = [...reps].sort((a, b) => a.start - b.start);
  let out = '';
  let pos = 0;
  for (const r of sorted) {
    if (r.start < pos) continue;
    out += text.slice(pos, r.start) + r.text;
    pos = r.end;
  }
  return out + text.slice(pos);
}

/** Replaces inserted markers in the output with spaces so the gate does not match inside them. */
function maskMarkers(output: string, reps: Replacement[], original: string): string {
  const sorted = [...reps].sort((a, b) => a.start - b.start);
  let out = '';
  let pos = 0;
  for (const r of sorted) {
    if (r.start < pos) continue;
    out += original.slice(pos, r.start) + ' '.repeat(r.text.length);
    pos = r.end;
  }
  out += original.slice(pos);
  return out.length === output.length ? out : output;
}

function dedupeLeaks(leaks: Leak[]): Leak[] {
  const seen = new Set<string>();
  return leaks
    .sort((a, b) => a.paragraph - b.paragraph || a.start - b.start || b.end - a.end)
    .filter((l) => {
      const k = `${l.segmentId}:${l.start}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

function buildReport(spans: WorkSpan[], byKey: Map<string, Entity>): Report {
  const report: Report = { totalHits: 0, groups: 0, byType: {}, byCategory: {}, confidential: 0 };
  const groups = new Set<string>();
  for (const s of spans) {
    const e = byKey.get(s.key!);
    if (!e?.enabled) continue;
    report.totalHits++;
    groups.add(e.key);
    report.byType[e.type] = (report.byType[e.type] ?? 0) + 1;
    const c = CATEGORY_OF[e.type];
    report.byCategory[c] = (report.byCategory[c] ?? 0) + 1;
  }
  report.groups = groups.size;
  return report;
}

function buildMap(entities: Entity[]): PiiMap {
  return {
    format: 'anonimizator-pii-map',
    version: 1,
    createdAt: new Date().toISOString(),
    entries: entities
      .filter((e) => e.enabled && e.tag)
      .map((e) => ({ tag: e.tag, type: e.type, original: e.label, forms: e.forms })),
  };
}
