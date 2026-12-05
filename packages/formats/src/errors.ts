/** Error codes map to messages in packages/ui/src/i18n/pl.json ("messages.*"). */
export type FormatErrorCode =
  'doc' | 'tooLarge' | 'broken' | 'zipLimit' | 'xmlEntity' | 'unsupported' | 'encrypted';

export class FormatError extends Error {
  constructor(
    readonly code: FormatErrorCode,
    readonly params: Record<string, string | number> = {},
  ) {
    super(code);
    this.name = 'FormatError';
  }
}

export interface Limits {
  /** Maximum input size in bytes. Infinity in the desktop app. */
  maxFileBytes: number;
  /** Maximum total uncompressed size of a ZIP container. */
  maxUnzippedBytes: number;
  maxZipEntries: number;
  maxCompressionRatio: number;
}

export const BROWSER_LIMITS: Limits = {
  maxFileBytes: 50 * 1024 * 1024,
  maxUnzippedBytes: 200 * 1024 * 1024,
  maxZipEntries: 5000,
  maxCompressionRatio: 100,
};

export const DESKTOP_LIMITS: Limits = { ...BROWSER_LIMITS, maxFileBytes: Number.POSITIVE_INFINITY };

export function checkSize(bytes: Uint8Array, limits: Limits): void {
  if (bytes.byteLength > limits.maxFileBytes) {
    throw new FormatError('tooLarge', { size: Math.ceil(bytes.byteLength / (1024 * 1024)) });
  }
}
