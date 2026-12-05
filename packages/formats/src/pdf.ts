import type { DocumentModel, Warning } from '@anonimizator/core';
import { FormatError } from './errors';

/* eslint-disable @typescript-eslint/no-explicit-any */
type PdfJs = typeof import('pdfjs-dist/legacy/build/pdf.mjs');

let lib: Promise<PdfJs> | undefined;

/**
 * Loads pdf.js with its worker code in the same thread ("fake worker"), so no nested Worker and no
 * network request is needed. See ADR 0004.
 */
export function loadPdfJs(): Promise<PdfJs> {
  lib ??= (async () => {
    const g = globalThis as any;
    if (!g.pdfjsWorker) g.pdfjsWorker = await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
    return import('pdfjs-dist/legacy/build/pdf.mjs');
  })();
  return lib;
}

/** pdf.js asks this factory for CMaps, standard fonts and WASM. We have none of them offline. */
class OfflineDataFactory {
  constructor(_opts: unknown) {}
  async fetch({ kind }: { kind: string }): Promise<Uint8Array> {
    throw new Error(`${kind} is not available offline`);
  }
}

export const PDF_OPTIONS = {
  isEvalSupported: false,
  enableXfa: false,
  useWasm: false,
  useWorkerFetch: false,
  useSystemFonts: false,
  disableAutoFetch: true,
  disableStream: true,
  disableRange: true,
  disableWorkerRendering: true,
  isOffscreenCanvasSupported: false,
  BinaryDataFactory: OfflineDataFactory,
  verbosity: 0,
} as const;

export interface PdfItem {
  start: number;
  end: number;
  /** Text matrix [a, b, c, d, e, f] in PDF user space. */
  transform: number[];
  width: number;
}

export interface PdfPageLayout {
  /** Page size in points. */
  width: number;
  height: number;
  items: PdfItem[];
}

export interface PdfExtraction {
  model: DocumentModel;
  pages: PdfPageLayout[];
}

export async function openPdf(bytes: Uint8Array): Promise<any> {
  const pdfjs = await loadPdfJs();
  try {
    // pdf.js may detach the buffer; pass a copy.
    return await pdfjs.getDocument({ data: bytes.slice(), ...PDF_OPTIONS } as any).promise;
  } catch (e) {
    if ((e as { name?: string }).name === 'PasswordException') throw new FormatError('encrypted');
    throw new FormatError('broken');
  }
}

/** Extracts text per page with the position of every text item, for search and for redaction. */
export async function extractPdf(bytes: Uint8Array, name: string): Promise<PdfExtraction> {
  const pdf = await openPdf(bytes);
  const segments: DocumentModel['segments'] = [];
  const pages: PdfPageLayout[] = [];
  const scanPages: number[] = [];
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const view = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      let text = '';
      const items: PdfItem[] = [];
      for (const it of content.items as any[]) {
        if (typeof it.str !== 'string') continue;
        const start = text.length;
        text += it.str;
        items.push({ start, end: text.length, transform: it.transform, width: it.width });
        if (it.hasEOL) text += '\n';
      }
      pages.push({ width: view.width, height: view.height, items });
      if (!text.trim()) scanPages.push(n);
      segments.push({ id: `page${n}`, text, part: `strona ${n}` });
      page.cleanup();
    }
  } finally {
    await pdf.loadingTask.destroy();
  }
  const warnings: Warning[] = [];
  if (scanPages.length) warnings.push({ code: 'scan', params: { pages: scanPages.join(', ') } });
  return { model: { name, segments, warnings }, pages };
}
