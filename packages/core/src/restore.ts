import type { PiiMap } from './types';

export interface RestoreResult {
  text: string;
  /** Number of markers replaced. */
  restored: number;
  /** Markers that look like ours but are not in the map (the model may have invented them). */
  unknown: string[];
}

const MARKER = /\[\s*([A-ZĄĆĘŁŃÓŚŹŻ]+(?:_[A-ZĄĆĘŁŃÓŚŹŻ]+)*_\d+)(?:\s+((?:19|20)\d{2}))?\s*\]/g;

/** Replaces markers such as [OSOBA_1] with the original values from the map. */
export function restore(text: string, map: PiiMap): RestoreResult {
  const byTag = new Map(map.entries.map((e) => [e.tag, e.original]));
  let restored = 0;
  const unknown = new Set<string>();
  const out = text.replace(MARKER, (whole, tag: string) => {
    const v = byTag.get(tag);
    if (v === undefined) {
      unknown.add(`[${tag}]`);
      return whole;
    }
    restored++;
    return v;
  });
  return { text: out, restored, unknown: [...unknown] };
}
