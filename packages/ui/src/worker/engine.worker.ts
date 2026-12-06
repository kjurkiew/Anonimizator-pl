/// <reference lib="webworker" />
import { createEngine, serializeMap, type BatchResult, type Engine } from '@anonimizator/core';
import {
  FormatError,
  readDocument,
  sanitizeFileName,
  writeDocument,
  zip,
  type Format,
} from '@anonimizator/formats';
import type { Envelope, ReadOutcome, ReadSettings, Reply, Request } from './protocol';

declare const self: DedicatedWorkerGlobalScope;

let engine: Engine | undefined;
const files = new Map<string, { name: string; bytes: Uint8Array }>();
let read: Array<{ id: string; format: Format }> = [];
let lastSettings: ReadSettings | undefined;
let last: { result: BatchResult; ids: string[] } | undefined;
const models = new Map<string, ReadOutcome>();

async function handle(req: Request): Promise<{ data: unknown; transfer?: Transferable[] }> {
  switch (req.type) {
    case 'init': {
      // Load everything up front so that no request is made while documents are processed.
      engine = await createEngine();
      await import('@anonimizator/formats/pdf').then((m) => m.loadPdfJs());
      return { data: { ready: true } };
    }
    case 'add':
      for (const f of req.files) files.set(f.id, { name: f.name, bytes: new Uint8Array(f.bytes) });
      return { data: { ok: true } };
    case 'remove':
      files.delete(req.id);
      models.delete(req.id);
      return { data: { ok: true } };
    case 'read': {
      lastSettings = req.settings;
      const outcomes: ReadOutcome[] = [];
      read = [];
      for (const [id, f] of files) {
        try {
          const { format, model } = await readDocument(f.name, f.bytes, req.settings);
          const o: ReadOutcome = { id, name: f.name, format, model };
          models.set(id, o);
          outcomes.push(o);
          read.push({ id, format });
        } catch (e) {
          const err =
            e instanceof FormatError
              ? { code: e.code, params: e.params }
              : { code: 'broken', params: {} };
          outcomes.push({ id, name: f.name, error: err });
        }
      }
      return { data: { outcomes } };
    }
    case 'run': {
      if (!engine) engine = await createEngine();
      const docs = read.map(
        (r) => (models.get(r.id) as Extract<ReadOutcome, { model: unknown }>).model,
      );
      const result = engine.run(docs, req.options, req.decisions);
      last = { result, ids: read.map((r) => r.id) };
      return { data: last };
    }
    case 'write': {
      const out = writeOne(req.id, req.output);
      return { data: out, transfer: [out.bytes] };
    }
    case 'zip': {
      if (!last) throw new Error('no-result');
      const entries: Record<string, Uint8Array<ArrayBuffer>> = {};
      for (const id of last.ids) {
        const out = writeOne(id, req.outputs[id] ?? 'same');
        entries[uniqueName(entries, out.name)] = new Uint8Array(out.bytes);
      }
      if (last.result.map)
        entries['anonimizator.mapa-pii.json'] = new TextEncoder().encode(
          await serializeMap(last.result.map, req.password),
        );
      const bytes = zip(entries);
      const buf = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ) as ArrayBuffer;
      return {
        data: { name: 'anonimizator-wyniki.zip', bytes: buf, mime: 'application/zip' },
        transfer: [buf],
      };
    }
    case 'map': {
      if (!last?.result.map) throw new Error('no-map');
      return { data: { json: await serializeMap(last.result.map, req.password) } };
    }
    case 'check': {
      // The gate of the last run, over a fragment the user is about to copy.
      if (!engine) throw new Error('no-result');
      return { data: { leaks: engine.checkFragment(req.text) } };
    }
    case 'source': {
      if (!last) throw new Error('no-result');
      const idx = last.ids.indexOf(req.id);
      const f = files.get(req.id)!;
      const bytes = f.bytes.slice().buffer as ArrayBuffer;
      const format = read.find((r) => r.id === req.id)!.format;
      return { data: { bytes, result: last.result.documents[idx]!, format }, transfer: [bytes] };
    }
  }
}

function writeOne(id: string, output: 'same' | 'txt' | 'docx') {
  if (!last || !lastSettings) throw new Error('no-result');
  const idx = last.ids.indexOf(id);
  const f = files.get(id)!;
  const format = read.find((r) => r.id === id)!.format;
  const out = writeDocument(format, f.bytes, last.result.documents[idx]!, lastSettings, output);
  const buf = out.bytes.buffer.slice(
    out.bytes.byteOffset,
    out.bytes.byteOffset + out.bytes.byteLength,
  ) as ArrayBuffer;
  return { name: sanitizeFileName(out.name), bytes: buf, mime: out.mime };
}

function uniqueName(existing: Record<string, unknown>, name: string): string {
  if (!existing[name]) return name;
  let i = 2;
  const dot = name.indexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  while (existing[`${base} (${i})${ext}`]) i++;
  return `${base} (${i})${ext}`;
}

self.onmessage = async (ev: MessageEvent<Envelope>) => {
  const { id, request } = ev.data;
  try {
    const { data, transfer } = await handle(request);
    const reply: Reply = { id, ok: true, data };
    self.postMessage(reply, transfer ?? []);
  } catch (e) {
    const err =
      e instanceof FormatError
        ? { code: e.code, params: e.params }
        : { code: 'workerError', message: String((e as Error)?.message ?? e) };
    const reply: Reply = { id, ok: false, error: err };
    self.postMessage(reply);
  }
};
