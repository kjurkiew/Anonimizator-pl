import { unzipSync, zipSync, type Unzipped, type Zippable } from 'fflate';
import { FormatError, type Limits } from './errors';

/**
 * Unzips with limits on entry count, declared and actual uncompressed size and compression ratio.
 * Declared sizes are checked before inflating; actual sizes after, because headers can lie.
 */
export function safeUnzip(bytes: Uint8Array, limits: Limits): Unzipped {
  let entries = 0;
  let declared = 0;
  let files: Unzipped;
  try {
    files = unzipSync(bytes, {
      filter(file) {
        entries++;
        declared += file.originalSize;
        if (entries > limits.maxZipEntries) throw new FormatError('zipLimit');
        if (declared > limits.maxUnzippedBytes) throw new FormatError('zipLimit');
        if (
          file.size > 0 &&
          file.originalSize / file.size > limits.maxCompressionRatio &&
          file.originalSize > 1024 * 1024
        ) {
          throw new FormatError('zipLimit');
        }
        return true;
      },
    });
  } catch (e) {
    if (e instanceof FormatError) throw e;
    throw new FormatError('broken');
  }
  let actual = 0;
  for (const data of Object.values(files)) actual += data.byteLength;
  if (actual > limits.maxUnzippedBytes) throw new FormatError('zipLimit');
  if (
    bytes.byteLength > 0 &&
    actual / bytes.byteLength > limits.maxCompressionRatio &&
    actual > 1024 * 1024
  ) {
    throw new FormatError('zipLimit');
  }
  return files;
}

/** Zips files. Entries listed in `stored` are written without compression and first (ODT mimetype). */
export function zip(files: Unzipped, stored: string[] = []): Uint8Array {
  const z: Zippable = {};
  for (const name of stored) if (files[name]) z[name] = [files[name], { level: 0 }];
  for (const [name, data] of Object.entries(files)) {
    if (stored.includes(name)) continue;
    z[name] = [data, { level: 6 }];
  }
  return zipSync(z, { mtime: new Date('1980-01-01T00:00:00Z') });
}

export const utf8 = new TextDecoder('utf-8');
export const utf8Encode = new TextEncoder();
