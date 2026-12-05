import type { DocumentModel, DocumentResult, Segment, Warning } from '@anonimizator/core';
import type { Unzipped } from 'fflate';
import type { OfficeOptions } from './docx';
import { DEFAULT_OFFICE_OPTIONS } from './docx';
import { FormatError, type Limits } from './errors';
import { applyToPieces, buildSegment, type Segmented } from './runs';
import { safeUnzip, utf8, utf8Encode, zip } from './zip';
import {
  byTag,
  closest,
  parseXml,
  remove,
  serializeXml,
  type Document,
  type Element,
  type Node,
} from './xml';

const PARTS = ['content.xml', 'styles.xml', 'meta.xml'];

interface Loaded {
  files: Unzipped;
  xml: Map<string, Document>;
  segments: Array<Segment & { seg: Segmented }>;
  warnings: Warning[];
}

function walk(node: Node, p: Element, parts: Parameters<typeof buildSegment>[0]): void {
  for (let c = node.firstChild; c; c = c.nextSibling) {
    if (c.nodeType === 3) {
      const t = c as unknown as { data: string };
      parts.push({
        text: t.data,
        editable: true,
        get: () => t.data,
        set: (v) => (t.data = v),
        remove: () => remove(c!),
      });
    } else if (c.nodeType === 1) {
      const el = c as Element;
      if (el.tagName === 'text:p' || el.tagName === 'text:h') continue; // nested (notes): own segment
      if (
        el.tagName === 'text:note' ||
        el.tagName === 'office:annotation' ||
        el.tagName === 'draw:frame'
      ) {
        // Their paragraphs are separate segments.
        continue;
      }
      if (el.tagName === 'text:s') {
        const n = Number(el.getAttribute('text:c') ?? '1');
        parts.push({
          text: ' '.repeat(n),
          editable: false,
          get: () => '',
          set: () => undefined,
          remove: () => remove(el),
        });
      } else if (el.tagName === 'text:tab') {
        parts.push({
          text: '\t',
          editable: false,
          get: () => '',
          set: () => undefined,
          remove: () => remove(el),
        });
      } else if (el.tagName === 'text:line-break') {
        parts.push({
          text: '\n',
          editable: false,
          get: () => '',
          set: () => undefined,
          remove: () => remove(el),
        });
      } else {
        walk(el, p, parts);
      }
    }
  }
}

function load(bytes: Uint8Array, limits: Limits, opts: OfficeOptions): Loaded {
  const files = safeUnzip(bytes, limits);
  const mimetype = files['mimetype'] ? utf8.decode(files['mimetype']) : '';
  if (!files['content.xml'] || !mimetype.startsWith('application/vnd.oasis.opendocument.text')) {
    throw new FormatError(mimetype ? 'unsupported' : 'broken');
  }
  const xml = new Map<string, Document>();
  const segments: Loaded['segments'] = [];
  const warnings: Warning[] = [];
  for (const name of PARTS) {
    if (!files[name]) continue;
    const doc = parseXml(utf8.decode(files[name]!));
    xml.set(name, doc);
    if (name === 'meta.xml') {
      for (const tag of ['meta:initial-creator', 'dc:creator'])
        for (const el of byTag(doc, tag)) el.textContent = '';
      for (const tag of [
        'dc:title',
        'dc:subject',
        'dc:description',
        'meta:keyword',
        'meta:user-defined',
      ]) {
        byTag(doc, tag).forEach((el, i) => {
          const first = el.firstChild;
          if (!first || first.nodeType !== 3 || !(el.textContent ?? '').trim()) return;
          const parts: Parameters<typeof buildSegment>[0] = [];
          walk(el, el, parts);
          const seg = buildSegment(parts);
          segments.push({ id: `${name}@${tag}#${i}`, text: seg.text, part: 'metadane', seg });
        });
      }
      continue;
    }
    // Tracked changes: accepting means dropping the recorded deletions and the change marks.
    if (opts.acceptChanges) {
      for (const el of byTag(doc, 'text:tracked-changes')) remove(el);
      for (const tag of ['text:change', 'text:change-start', 'text:change-end'])
        for (const el of byTag(doc, tag)) remove(el);
    } else {
      for (const el of byTag(doc, 'dc:creator')) el.textContent = '';
    }
    if (opts.removeComments) {
      for (const tag of ['office:annotation', 'office:annotation-end'])
        for (const el of byTag(doc, tag)) remove(el);
    } else {
      for (const a of byTag(doc, 'office:annotation'))
        for (const c of byTag(a, 'dc:creator')) c.textContent = '';
    }
    if (opts.removeImages) {
      for (const f of byTag(doc, 'draw:frame'))
        if (byTag(f, 'draw:image').length || byTag(f, 'draw:object').length) remove(f);
    }
    for (const tag of ['text:p', 'text:h']) {
      byTag(doc, tag).forEach((p, i) => {
        const parts: Parameters<typeof buildSegment>[0] = [];
        walk(p, p, parts);
        const seg = buildSegment(parts);
        const inNote = closest(p, 'text:note')
          ? 'przypis'
          : closest(p, 'office:annotation')
            ? 'komentarz'
            : name === 'styles.xml'
              ? 'nagłówek lub stopka'
              : 'treść';
        if (seg.text.trim())
          segments.push({ id: `${name}#${tag}${i}`, text: seg.text, part: inNote, seg });
      });
    }
    for (const el of byTag(doc, 'svg:desc').concat(byTag(doc, 'svg:title'))) {
      const parts: Parameters<typeof buildSegment>[0] = [];
      walk(el, el, parts);
      const seg = buildSegment(parts);
      if (seg.text.trim())
        segments.push({
          id: `${name}@alt#${segments.length}`,
          text: seg.text,
          part: 'tekst alternatywny',
          seg,
        });
    }
    // Hyperlink targets.
    byTag(doc, 'text:a').forEach((a, i) => {
      const href = a.getAttribute('xlink:href') ?? '';
      if (!href.trim()) return;
      const seg = buildSegment([
        {
          text: href,
          editable: true,
          get: () => a.getAttribute('xlink:href') ?? '',
          set: (v) => a.setAttribute('xlink:href', v),
          remove: () => undefined,
        },
      ]);
      segments.push({ id: `${name}@href#${i}`, text: href, part: 'hiperłącze', seg });
    });
  }
  const pictures = Object.keys(files).filter((n) => /^Pictures\//.test(n));
  const objects = Object.keys(files).filter((n) => /^Object /.test(n));
  if (opts.removeImages) {
    for (const n of [...pictures, ...objects]) delete files[n];
    const manifest = files['META-INF/manifest.xml'];
    if (manifest) {
      const doc = parseXml(utf8.decode(manifest));
      for (const e of byTag(doc, 'manifest:file-entry')) {
        const p = e.getAttribute('manifest:full-path') ?? '';
        if (/^(Pictures\/|Object )/.test(p)) remove(e);
      }
      xml.set('META-INF/manifest.xml', doc);
    }
  } else {
    if (pictures.length) warnings.push({ code: 'images', params: { n: pictures.length } });
    if (objects.length) warnings.push({ code: 'embedded', params: { n: objects.length } });
  }
  return { files, xml, segments, warnings };
}

export function extractOdt(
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

export function applyOdt(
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
  return zip(out, ['mimetype']);
}
