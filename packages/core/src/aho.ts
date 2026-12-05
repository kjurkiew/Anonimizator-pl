/** Aho-Corasick automaton for finding many literal patterns in one pass. */
export interface AhoMatch<T> {
  start: number;
  end: number;
  value: T;
}

interface Node<T> {
  next: Map<string, number>;
  fail: number;
  out: Array<{ len: number; value: T }>;
}

export class AhoCorasick<T> {
  private nodes: Node<T>[] = [{ next: new Map(), fail: 0, out: [] }];
  private built = false;

  constructor(private readonly caseInsensitive = false) {}

  add(pattern: string, value: T): void {
    if (!pattern) return;
    const p = this.caseInsensitive ? pattern.toLocaleLowerCase('pl') : pattern;
    let cur = 0;
    for (const ch of p) {
      let nxt = this.nodes[cur]!.next.get(ch);
      if (nxt === undefined) {
        nxt = this.nodes.length;
        this.nodes.push({ next: new Map(), fail: 0, out: [] });
        this.nodes[cur]!.next.set(ch, nxt);
      }
      cur = nxt;
    }
    this.nodes[cur]!.out.push({ len: p.length, value });
    this.built = false;
  }

  private build(): void {
    const queue: number[] = [];
    for (const [, n] of this.nodes[0]!.next) {
      this.nodes[n]!.fail = 0;
      queue.push(n);
    }
    while (queue.length) {
      const r = queue.shift()!;
      for (const [ch, u] of this.nodes[r]!.next) {
        queue.push(u);
        let f = this.nodes[r]!.fail;
        while (f !== 0 && !this.nodes[f]!.next.has(ch)) f = this.nodes[f]!.fail;
        const cand = this.nodes[f]!.next.get(ch);
        this.nodes[u]!.fail = cand !== undefined && cand !== u ? cand : 0;
        this.nodes[u]!.out.push(...this.nodes[this.nodes[u]!.fail]!.out);
      }
    }
    this.built = true;
  }

  /** All matches; `boundary` restricts them to whole words. */
  search(text: string, boundary = true): AhoMatch<T>[] {
    if (!this.built) this.build();
    const t = this.caseInsensitive ? text.toLocaleLowerCase('pl') : text;
    const out: AhoMatch<T>[] = [];
    let cur = 0;
    // Iterate by UTF-16 unit; patterns were added per code point, which is identical for BMP text.
    for (let i = 0; i < t.length; i++) {
      const ch = t[i]!;
      while (cur !== 0 && !this.nodes[cur]!.next.has(ch)) cur = this.nodes[cur]!.fail;
      cur = this.nodes[cur]!.next.get(ch) ?? 0;
      for (const o of this.nodes[cur]!.out) {
        const start = i + 1 - o.len;
        const end = i + 1;
        if (boundary && (isWordChar(text[start - 1]) || isWordChar(text[end]))) continue;
        out.push({ start, end, value: o.value });
      }
    }
    return out;
  }

  get size(): number {
    return this.nodes.length;
  }
}

const WORD = /[\p{L}\p{N}]/u;
export function isWordChar(ch: string | undefined): boolean {
  return ch !== undefined && WORD.test(ch);
}
