/**
 * Extension point for OCR of scanned pages (planned for 1.1, see ADR 0005).
 * The default provider recognises nothing, so scanned pages only produce a warning.
 */
export interface OcrProvider {
  readonly available: boolean;
  /** Returns text for an image of one page, or null when OCR is not available. */
  recognize(image: Uint8Array, lang: 'pol'): Promise<string | null>;
}

export const noOcr: OcrProvider = {
  available: false,
  recognize: async () => null,
};
