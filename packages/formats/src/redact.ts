import type { DocumentResult } from '@anonimizator/core';
import { PDFDocument } from 'pdf-lib';
import { extractPdf, openPdf, type PdfPageLayout } from './pdf';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Rectangles in PDF user space (origin bottom-left) that cover the characters [start, end) of a page.
 * Character positions inside an item are interpolated from the item width.
 */
export function rectsFor(layout: PdfPageLayout, start: number, end: number, margin = 1.5): Rect[] {
  const out: Rect[] = [];
  for (const it of layout.items) {
    if (it.end <= start || it.start >= end || it.end === it.start) continue;
    const len = it.end - it.start;
    const from = Math.max(start, it.start) - it.start;
    const to = Math.min(end, it.end) - it.start;
    const [a, b, c, d, e, f] = it.transform as [number, number, number, number, number, number];
    const fontSize = Math.hypot(c, d) || Math.hypot(a, b);
    const x0 = e + (it.width * from) / len;
    const x1 = e + (it.width * to) / len;
    out.push({
      x: x0 - margin,
      y: f - fontSize * 0.25 - margin,
      width: x1 - x0 + 2 * margin,
      height: fontSize * 1.2 + 2 * margin,
    });
  }
  return out;
}

export interface CanvasLike {
  width: number;
  height: number;
  getContext(type: '2d'): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
}

export interface RedactOptions {
  /** Render scale; 2 gives about 144 dpi. */
  scale?: number;
  createCanvas(width: number, height: number): CanvasLike;
  /** Encodes the canvas as JPEG or PNG bytes. */
  encode(canvas: CanvasLike): Promise<{ bytes: Uint8Array; type: 'jpeg' | 'png' }>;
}

/**
 * Builds a new PDF in which every page is an image with black boxes over the replaced ranges.
 * The result has no text layer, so nothing can be copied from under a box.
 */
export async function redactPdf(
  bytes: Uint8Array,
  result: DocumentResult,
  opts: RedactOptions,
): Promise<Uint8Array> {
  const scale = opts.scale ?? 2;
  const { pages } = await extractPdf(bytes, result.name);
  const pdf = await openPdf(bytes);
  const out = await PDFDocument.create();
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const viewport = page.getViewport({ scale });
      const canvas = opts.createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      const seg = result.segments.find((s) => s.id === `page${n}`);
      const layout = pages[n - 1]!;
      ctx.fillStyle = '#000000';
      for (const r of seg?.replacements ?? []) {
        for (const rect of rectsFor(layout, r.start, r.end)) {
          const [x0, y0] = viewport.convertToViewportPoint(rect.x, rect.y) as [number, number];
          const [x1, y1] = viewport.convertToViewportPoint(
            rect.x + rect.width,
            rect.y + rect.height,
          ) as [number, number];
          ctx.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
        }
      }
      const img = await opts.encode(canvas);
      const embedded =
        img.type === 'jpeg' ? await out.embedJpg(img.bytes) : await out.embedPng(img.bytes);
      const p = out.addPage([layout.width, layout.height]);
      p.drawImage(embedded, { x: 0, y: 0, width: layout.width, height: layout.height });
      page.cleanup();
    }
  } finally {
    await pdf.loadingTask.destroy();
  }
  out.setProducer('Anonimizator');
  out.setCreator('Anonimizator');
  return out.save();
}
