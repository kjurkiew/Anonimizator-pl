import type { Envelope, Reply, Request, ResponseMap } from './protocol';

export class WorkerError extends Error {
  constructor(
    readonly code: string,
    readonly params: Record<string, string | number> = {},
  ) {
    super(code);
  }
}

/** Promise-based client for the engine worker. `reset()` terminates the worker and frees its memory. */
export class EngineClient {
  private worker: Worker;
  private seq = 0;
  private pending = new Map<
    number,
    { resolve: (v: unknown) => void; reject: (e: unknown) => void }
  >();

  constructor(private readonly factory: () => Worker) {
    this.worker = this.spawn();
  }

  private spawn(): Worker {
    const w = this.factory();
    w.onmessage = (ev: MessageEvent<Reply>) => {
      const p = this.pending.get(ev.data.id);
      if (!p) return;
      this.pending.delete(ev.data.id);
      if (ev.data.ok) p.resolve(ev.data.data);
      else p.reject(new WorkerError(ev.data.error.code, ev.data.error.params));
    };
    w.onerror = () => {
      for (const p of this.pending.values()) p.reject(new WorkerError('workerError'));
      this.pending.clear();
    };
    return w;
  }

  call<T extends Request['type']>(
    request: Extract<Request, { type: T }>,
    transfer: Transferable[] = [],
  ): Promise<ResponseMap[T]> {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
      const env: Envelope = { id, request };
      this.worker.postMessage(env, transfer);
    });
  }

  /** Ends the worker (dropping all documents it held) and starts a fresh one. */
  async reset(): Promise<void> {
    this.worker.terminate();
    for (const p of this.pending.values()) p.reject(new WorkerError('reset'));
    this.pending.clear();
    this.worker = this.spawn();
    await this.call({ type: 'init' });
  }
}

export function createWebEngine(): EngineClient {
  return new EngineClient(
    () => new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' }),
  );
}
