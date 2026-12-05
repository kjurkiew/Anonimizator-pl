import type { DocumentModel, DocumentResult, Segment, Warning } from '@anonimizator/core';
import type { Unzipped } from 'fflate';
import { FormatError, type Limits } from './errors';
import { applyToPieces, buildSegment, type Segmented } from './runs';
import { safeUnzip, utf8, utf8Encode, zip } from './zip';
import {
  byTag,
  closest,
  parseXml,
  remove,
  serializeXml,
  unwrap,
  type Document,
  type Element,
} from './xml';

export interface OfficeOptions {
  /** Accept tracked changes (drop deletions, keep insertions). */
  acceptChanges: boolean;
  /** Remove comments; otherwise anonymise them. */
  removeComments: boolean;
  /** Remove images, charts and embedded objects. */
  removeImages: boolean;
}

export const DEFAULT_OFFICE_OPTIONS: OfficeOptions = {
  acceptChanges: true,
  removeComments: true,
  removeImages: false,
};

const TEXT_PARTS = /^word\/(document|header\d*|footer\d*|footnotes|endnotes|comments)\.xml$/;
const PART_LABEL: Record<string, string> = {
  document: 'treść',
  header: 'nagłówek',
  footer: 'stopka',
  footnotes: 'przypis',
  endnotes: 'przypis końcowy',
  comments: 'komentarz',
};

interface Loaded {
  files: Unzipped;
  xml: Map<string, Document>;
  segments: Array<Segment & { seg: Segmented }>;
  warnings: Warning[];
}

function partLabel(name: string): string {
  const m = /word\/([a-z]+)/.exec(name);
  return PART_LABEL[m?.[1] ?? ''] ?? name;
}

function textPiece(el: Element) {
  return {
    text: el.textContent ?? '',
    editable: true,
    get: () => el.textContent ?? '',
    set: (v: string) => {
      el.textContent = v;
      el.setAttribute('xml:space', 'preserve');
    },
    remove: () => remove(el),
  };
}

function fixedPiece(el: Element, text: string) {
  return { text, editable: false, get: () => text, set: () => undefined, remove: () => remove(el) };
}

/** Accepts tracked changes in one part. */
function acceptChanges(doc: Document): void {
  for (const tag of ['w:del', 'w:moveFrom']) for (const el of byTag(doc, tag)) remove(el);
  for (const tag of ['w:ins', 'w:moveTo']) for (const el of byTag(doc, tag)) unwrap(el);
  for (const tag of [
    'w:rPrChange',
    'w:pPrChange',
    'w:sectPrChange',
    'w:tblPrChange',
    'w:trPrChange',
    'w:tcPrChange',
    'w:tblGridChange',
    'w:numberingChange',
    'w:moveFromRangeStart',
    'w:moveFromRangeEnd',
    'w:moveToRangeStart',
    'w:moveToRangeEnd',
    'w:cellIns',
    'w:cellDel',
    'w:cellMerge',
  ]) {
    for (const el of byTag(doc, tag)) remove(el);
  }
}

function removeCommentMarks(doc: Document): void {
  for (const tag of ['w:commentRangeStart', 'w:commentRangeEnd'])
    for (const el of byTag(doc, tag)) remove(el);
  for (const ref of byTag(doc, 'w:commentReference')) {
    const run = closest(ref, 'w:r');
    remove(run ?? ref);
  }
}

/** Removes author names from attributes in any part. */
function clearAuthors(doc: Document): void {
  const all = byTag(doc, '*');
  for (const el of all) {
    if (el.hasAttribute('w:author')) el.setAttribute('w:author', '');
    if (el.hasAttribute('w:initials')) el.setAttribute('w:initials', '');
  }
}

function removeImages(doc: Document): void {
  for (const tag of ['w:drawing', 'w:pict', 'w:object', 'mc:AlternateContent']) {
    for (const el of byTag(doc, tag)) {
      // Keep text boxes: drop only drawings that do not contain text.
      if (byTag(el, 'w:txbxContent').length) continue;
      remove(el);
    }
  }
}

/** Collects the paragraphs of one part as segments. Nested paragraphs (text boxes) get their own segment. */
function paragraphs(doc: Document, part: string, out: Loaded['segments']): void {
  byTag(doc, 'w:p').forEach((p, i) => {
    const parts: Parameters<typeof buildSegment>[0] = [];
    const instr: Parameters<typeof buildSegment>[0] = [];
    for (const el of byTag(p, '*')) {
      if (closest(el, 'w:p') !== p) continue;
      switch (el.tagName) {
        case 'w:t':
        case 'w:delText':
          parts.push(textPiece(el));
          break;
        case 'w:tab':
          if (closest(el, 'w:r')) parts.push(fixedPiece(el, '\t'));
          break;
        case 'w:br':
        case 'w:cr':
          parts.push(fixedPiece(el, '\n'));
          break;
        case 'w:noBreakHyphen':
          parts.push(fixedPiece(el, '-'));
          break;
        case 'w:instrText':
          instr.push(textPiece(el));
          break;
      }
    }
    const seg = buildSegment(parts);
    if (seg.text.trim())
      out.push({ id: `${part}#${i}`, text: seg.text, part: partLabel(part), seg });
    if (instr.length) {
      const s = buildSegment(instr);
      if (s.text.trim()) out.push({ id: `${part}#${i}:instr`, text: s.text, part: 'pole', seg: s });
    }
  });
  // Alternative text of images and shapes.
  for (const tag of ['wp:docPr', 'pic:cNvPr', 'v:shape']) {
    byTag(doc, tag).forEach((el, i) => {
      for (const attr of ['descr', 'title', 'alt']) {
        const v = el.getAttribute(attr);
        if (!v || !v.trim()) continue;
        const seg = buildSegment([
          {
            text: v,
            editable: true,
            get: () => el.getAttribute(attr) ?? '',
            set: (x) => el.setAttribute(attr, x),
            remove: () => el.removeAttribute(attr),
          },
        ]);
        out.push({ id: `${part}@${tag}#${i}.${attr}`, text: v, part: 'tekst alternatywny', seg });
      }
    });
  }
}

/** Simple text elements in metadata parts (title, subject, custom properties). */
function metadataSegments(
  doc: Document,
  part: string,
  tags: string[],
  out: Loaded['segments'],
): void {
  for (const tag of tags) {
    byTag(doc, tag).forEach((el, i) => {
      const t = el.textContent ?? '';
      if (!t.trim()) return;
      const seg = buildSegment([textPiece(el)]);
      out.push({ id: `${part}@${tag}#${i}`, text: t, part: 'metadane', seg });
    });
  }
}

function load(bytes: Uint8Array, limits: Limits, opts: OfficeOptions): Loaded {
  const files = safeUnzip(bytes, limits);
  if (!files['word/document.xml']) {
    if (files['xl/workbook.xml'] || files['ppt/presentation.xml'])
      throw new FormatError('unsupported');
    throw new FormatError('broken');
  }
  const xml = new Map<string, Document>();
  const segments: Loaded['segments'] = [];
  const warnings: Warning[] = [];
  const names = Object.keys(files).sort((a, b) => order(a) - order(b) || a.localeCompare(b));

  for (const name of names) {
    if (!/\.(xml|rels)$/.test(name)) continue;
    const doc = parseXml(utf8.decode(files[name]!));
    xml.set(name, doc);
    clearAuthors(doc);
    if (TEXT_PARTS.test(name)) {
      if (opts.acceptChanges) acceptChanges(doc);
      if (opts.removeComments) removeCommentMarks(doc);
      if (opts.removeImages) removeImages(doc);
      if (name === 'word/comments.xml' && opts.removeComments) {
        for (const c of byTag(doc, 'w:comment')) remove(c);
        continue;
      }
      paragraphs(doc, name, segments);
    } else if (name === 'docProps/core.xml') {
      for (const tag of ['dc:creator', 'cp:lastModifiedBy'])
        for (const el of byTag(doc, tag)) el.textContent = '';
      metadataSegments(
        doc,
        name,
        ['dc:title', 'dc:subject', 'dc:description', 'cp:keywords', 'cp:category'],
        segments,
      );
    } else if (name === 'docProps/app.xml') {
      for (const tag of ['Company', 'Manager'])
        for (const el of byTag(doc, tag)) el.textContent = '';
    } else if (name === 'docProps/custom.xml') {
      metadataSegments(doc, name, ['vt:lpwstr', 'vt:lpstr', 'vt:bstr'], segments);
    } else if (name === 'word/people.xml') {
      for (const p of byTag(doc, 'w15:person')) remove(p);
    } else if (name.endsWith('.rels')) {
      byTag(doc, 'Relationship').forEach((rel, i) => {
        if (rel.getAttribute('TargetMode') !== 'External') return;
        const target = rel.getAttribute('Target') ?? '';
        let decoded = target;
        try {
          decoded = decodeURIComponent(target);
        } catch {
          /* keep raw */
        }
        if (!decoded.trim()) return;
        const seg = buildSegment([
          {
            text: decoded,
            editable: true,
            get: () => decoded,
            set: (v) => rel.setAttribute('Target', v),
            remove: () => undefined,
          },
        ]);
        segments.push({ id: `${name}@rel#${i}`, text: decoded, part: 'hiperłącze', seg });
      });
    }
  }
  if (opts.removeComments) {
    for (const n of [
      'word/commentsExtended.xml',
      'word/commentsIds.xml',
      'word/commentsExtensible.xml',
    ]) {
      const d = xml.get(n);
      if (d?.documentElement)
        while (d.documentElement.firstChild)
          d.documentElement.removeChild(d.documentElement.firstChild);
    }
  }
  const media = Object.keys(files).filter((n) => /^word\/media\//.test(n));
  const embedded = Object.keys(files).filter((n) =>
    /^word\/(embeddings|charts|diagrams)\//.test(n),
  );
  if (!opts.removeImages) {
    if (media.length) warnings.push({ code: 'images', params: { n: media.length } });
    if (embedded.length) warnings.push({ code: 'embedded', params: { n: embedded.length } });
  }
  if (opts.removeImages) dropMedia(files, xml);
  return { files, xml, segments, warnings };
}

function order(name: string): number {
  if (name === 'word/document.xml') return 0;
  if (/^word\/header/.test(name)) return 1;
  if (/^word\/footer/.test(name)) return 2;
  if (/^word\/(foot|end)notes/.test(name)) return 3;
  if (name === 'word/comments.xml') return 4;
  return 5;
}

/** Deletes media files and their relationships. */
function dropMedia(files: Unzipped, xml: Map<string, Document>): void {
  for (const name of Object.keys(files)) {
    if (/^word\/(media|embeddings|charts|diagrams)\//.test(name)) {
      delete files[name];
      xml.delete(name);
    }
  }
  for (const [name, doc] of xml) {
    if (!name.endsWith('.rels')) continue;
    for (const rel of byTag(doc, 'Relationship')) {
      const t = rel.getAttribute('Target') ?? '';
      if (
        rel.getAttribute('TargetMode') !== 'External' &&
        /(^|\/)(media|embeddings|charts|diagrams)\//.test(t)
      )
        remove(rel);
    }
  }
  const ct = xml.get('[Content_Types].xml');
  if (ct) {
    for (const o of byTag(ct, 'Override')) {
      if (/^\/word\/(embeddings|charts|diagrams)\//.test(o.getAttribute('PartName') ?? ''))
        remove(o);
    }
  }
}

export function extractDocx(
  bytes: Uint8Array,
  name: string,
  limits: Limits,
  opts: OfficeOptions = DEFAULT_OFFICE_OPTIONS,
): DocumentModel {
  const l = load(bytes, limits, opts);
  return {
    name,
    segments: l.segments.map(({ id, text, part }) => ({ id, text, part })),
    warnings: l.warnings,
  };
}

export function applyDocx(
  bytes: Uint8Array,
  result: DocumentResult,
  limits: Limits,
  opts: OfficeOptions = DEFAULT_OFFICE_OPTIONS,
): Uint8Array {
  const l = load(bytes, limits, opts);
  const byId = new Map(result.segments.map((s) => [s.id, s]));
  for (const s of l.segments) {
    const r = byId.get(s.id);
    if (!r) continue;
    if (r.original !== s.text) throw new FormatError('broken');
    applyToPieces(s.seg, r.replacements);
  }
  const out: Unzipped = {};
  for (const [name, data] of Object.entries(l.files)) {
    const doc = l.xml.get(name);
    out[name] = doc ? utf8Encode.encode(serializeXml(doc)) : data;
  }
  return zip(out, ['[Content_Types].xml']);
}

/** Every text in every XML part of a DOCX, for tests and the post-export check. */
export function allDocxText(bytes: Uint8Array, limits: Limits): string {
  const files = safeUnzip(bytes, limits);
  return Object.entries(files)
    .filter(([n]) => /\.(xml|rels)$/.test(n))
    .map(([, d]) => utf8.decode(d))
    .join('\n');
}
