import type { Replacement } from '@anonimizator/core';

/** A part of a segment's text that lives in one place of the source XML. */
export interface Piece {
  start: number;
  end: number;
  /** Text pieces can be edited; tabs and breaks can only be removed. */
  editable: boolean;
  get(): string;
  set(value: string): void;
  remove(): void;
}

export interface Segmented {
  text: string;
  pieces: Piece[];
}

export function buildSegment(
  parts: Array<Omit<Piece, 'start' | 'end'> & { text: string }>,
): Segmented {
  let text = '';
  const pieces: Piece[] = [];
  for (const p of parts) {
    const start = text.length;
    text += p.text;
    pieces.push({
      start,
      end: text.length,
      editable: p.editable,
      get: p.get,
      set: p.set,
      remove: p.remove,
    });
  }
  return { text, pieces };
}

/**
 * Writes replacements into the pieces. The marker goes into the first editable piece of the range,
 * the rest of the range is deleted from the following pieces. Replacements are applied right to left
 * so offsets of earlier pieces stay valid.
 */
export function applyToPieces(seg: Segmented, replacements: Replacement[]): void {
  const reps = [...replacements].sort((a, b) => b.start - a.start);
  for (const r of reps) {
    const hit = seg.pieces.filter((p) => p.start < r.end && r.start < p.end);
    let placed = false;
    for (const p of hit) {
      const from = Math.max(r.start, p.start) - p.start;
      const to = Math.min(r.end, p.end) - p.start;
      if (!p.editable) {
        if (from === 0 && to === p.end - p.start) p.remove();
        continue;
      }
      const cur = p.get();
      const insert = placed ? '' : r.text;
      placed = true;
      p.set(cur.slice(0, from) + insert + cur.slice(to));
    }
    if (!placed && hit.length) {
      // Range covered only non-editable pieces (rare): nothing to write the marker into.
    }
  }
}
