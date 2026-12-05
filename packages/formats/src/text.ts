import type { DocumentModel, DocumentResult, Warning } from '@anonimizator/core';
import { utf8Encode } from './zip';

export interface DecodedText {
  text: string;
  encoding: 'utf-8' | 'windows-1250' | 'iso-8859-2';
}

/**
 * Decodes text files: UTF-8 first; on invalid bytes Windows-1250 or ISO-8859-2,
 * chosen by the byte values of Ś, ś, Ź, ź, which differ between the two.
 */
export function decodeText(bytes: Uint8Array): DecodedText {
  let start = 0;
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) start = 3;
  const body = bytes.subarray(start);
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(body), encoding: 'utf-8' };
  } catch {
    let cp1250 = 0;
    let iso = 0;
    for (const b of body) {
      if (b === 0x8c || b === 0x9c || b === 0x8f || b === 0x9f) cp1250++;
      if (b === 0xa6 || b === 0xb6 || b === 0xac || b === 0xbc) iso++;
    }
    const encoding = iso > cp1250 ? 'iso-8859-2' : 'windows-1250';
    return { text: new TextDecoder(encoding).decode(body), encoding };
  }
}

/** Paragraph separator: blank lines in TXT and MD. Single newlines stay inside a segment. */
export function splitParagraphs(text: string): Array<{ text: string; sep: string }> {
  const out: Array<{ text: string; sep: string }> = [];
  const re = /\r?\n[ \t]*\r?\n(?:[ \t]*\r?\n)*/g;
  let pos = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    out.push({ text: text.slice(pos, m.index), sep: m[0] });
    pos = m.index + m[0].length;
  }
  out.push({ text: text.slice(pos), sep: '' });
  return out;
}

export function extractText(bytes: Uint8Array, name: string): DocumentModel {
  const { text, encoding } = decodeText(bytes);
  const warnings: Warning[] =
    encoding === 'utf-8' ? [] : [{ code: 'encoding', params: { encoding } }];
  const segments = splitParagraphs(text).map((p, i) => ({ id: `p${i}`, text: p.text }));
  return { name, segments, warnings };
}

/** Rebuilds the text file in UTF-8 with the original paragraph separators. */
export function applyText(bytes: Uint8Array, result: DocumentResult): Uint8Array {
  const { text } = decodeText(bytes);
  const parts = splitParagraphs(text);
  const byId = new Map(result.segments.map((s) => [s.id, s.output]));
  return utf8Encode.encode(parts.map((p, i) => (byId.get(`p${i}`) ?? p.text) + p.sep).join(''));
}

/** Joins the output of all segments (used for "Kopiuj tekst" and for PDF → TXT). */
export function resultToText(result: DocumentResult): string {
  return result.segments.map((s) => s.output).join('\n\n');
}
