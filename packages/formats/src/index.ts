import type { DocumentModel, DocumentResult } from '@anonimizator/core';
import { applyDocx, DEFAULT_OFFICE_OPTIONS, extractDocx, type OfficeOptions } from './docx';
import { writeDocx } from './docx-writer';
import { checkSize, FormatError, type Limits } from './errors';
import { applyOdt, extractOdt } from './odt';
import { applyText, extractText, resultToText } from './text';
import { utf8Encode } from './zip';

export * from './errors';
export { DEFAULT_OFFICE_OPTIONS, type OfficeOptions, allDocxText } from './docx';
export { writeDocx } from './docx-writer';
export { decodeText, resultToText } from './text';
export { safeUnzip, zip } from './zip';
export { parseXml } from './xml';

export type Format = 'docx' | 'odt' | 'pdf' | 'txt' | 'md';

/** Recognises the format from the content first and the extension second. */
export function detectFormat(name: string, bytes: Uint8Array): Format {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? '';
  const head = bytes.subarray(0, 8);
  const isOle = head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0;
  const isZip = head[0] === 0x50 && head[1] === 0x4b;
  const isPdf = head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46;
  if (isOle) throw new FormatError(ext === 'doc' ? 'doc' : ext === 'docx' ? 'encrypted' : 'doc');
  if (isPdf) return 'pdf';
  if (new TextDecoder().decode(bytes.subarray(0, 5)) === '{\\rtf')
    throw new FormatError('unsupported', { ext: 'rtf' });
  if (isZip) {
    if (ext === 'odt') return 'odt';
    if (ext === 'docx' || ext === 'docm') return 'docx';
    if (ext === 'xlsx' || ext === 'pptx' || ext === 'ods' || ext === 'odp')
      throw new FormatError('unsupported', { ext });
    return 'docx';
  }
  if (ext === 'doc') throw new FormatError('doc');
  if (['xls', 'xlsx', 'ppt', 'pptx', 'rtf', 'pages', 'odp', 'ods'].includes(ext))
    throw new FormatError('unsupported', { ext });
  if (ext === 'md' || ext === 'markdown') return 'md';
  return 'txt';
}

export interface ReadOptions extends OfficeOptions {
  limits: Limits;
}

/** Reads a file into a DocumentModel. PDF support is loaded on demand. */
export async function readDocument(
  name: string,
  bytes: Uint8Array,
  opts: ReadOptions,
): Promise<{ format: Format; model: DocumentModel }> {
  checkSize(bytes, opts.limits);
  const format = detectFormat(name, bytes);
  switch (format) {
    case 'docx':
      return { format, model: extractDocx(bytes, name, opts.limits, opts) };
    case 'odt':
      return { format, model: extractOdt(bytes, name, opts.limits, opts) };
    case 'pdf': {
      const { extractPdf } = await import('./pdf');
      return { format, model: (await extractPdf(bytes, name)).model };
    }
    default:
      return { format, model: extractText(bytes, name) };
  }
}

export type OutputKind = 'same' | 'txt' | 'docx';

export interface WrittenFile {
  name: string;
  bytes: Uint8Array;
  mime: string;
}

const MIME: Record<string, string> = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  odt: 'application/vnd.oasis.opendocument.text',
  txt: 'text/plain;charset=utf-8',
  md: 'text/markdown;charset=utf-8',
  pdf: 'application/pdf',
};

/** Output name: "akt.docx" → "akt.anon.docx". Path separators and control characters are removed. */
export function outputName(name: string, ext: string): string {
  const clean = sanitizeFileName(name);
  const base = clean.replace(/\.[^.]+$/, '') || 'dokument';
  return `${base}.anon.${ext}`;
}

export function sanitizeFileName(name: string): string {
  return (
    name
      .replace(/[/\\]/g, '_')
      .replace(/[\p{Cc}\p{Cf}]/gu, '')
      .replace(/^\.+/, '')
      .replace(/[<>:"|?*]/g, '_')
      .trim()
      .slice(0, 200) || 'dokument'
  );
}

/** Writes the anonymised file. PDF goes to TXT or DOCX here; the redacted PDF is built by redact.ts. */
export function writeDocument(
  format: Format,
  bytes: Uint8Array,
  result: DocumentResult,
  opts: ReadOptions = {
    ...DEFAULT_OFFICE_OPTIONS,
    limits: {
      maxFileBytes: Infinity,
      maxUnzippedBytes: 200 * 1024 * 1024,
      maxZipEntries: 5000,
      maxCompressionRatio: 100,
    },
  },
  output: OutputKind = 'same',
): WrittenFile {
  // The engine has already replaced data in the name (or chosen a neutral one).
  const name = result.outputName ? `${result.outputName}.${format}` : result.name;
  if (output === 'docx' && format !== 'docx') {
    return {
      name: outputName(name, 'docx'),
      bytes: writeDocx(result.segments.map((s) => s.output)),
      mime: MIME.docx!,
    };
  }
  if (output === 'txt' || format === 'pdf') {
    return {
      name: outputName(name, 'txt'),
      bytes: utf8Encode.encode(resultToText(result)),
      mime: MIME.txt!,
    };
  }
  switch (format) {
    case 'docx':
      return {
        name: outputName(name, 'docx'),
        bytes: applyDocx(bytes, result, opts.limits, opts),
        mime: MIME.docx!,
      };
    case 'odt':
      return {
        name: outputName(name, 'odt'),
        bytes: applyOdt(bytes, result, opts.limits, opts),
        mime: MIME.odt!,
      };
    default:
      return {
        name: outputName(name, format),
        bytes: applyText(bytes, result),
        mime: MIME[format]!,
      };
  }
}
export { noOcr, type OcrProvider } from './ocr';
