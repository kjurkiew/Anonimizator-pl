import type {
  BatchResult,
  Decision,
  DocumentModel,
  DocumentResult,
  Leak,
  Options,
} from '@anonimizator/core';
import type { Format, Limits, OfficeOptions, OutputKind } from '@anonimizator/formats';

export interface ReadSettings extends OfficeOptions {
  limits: Limits;
}

export type ReadOutcome =
  | { id: string; name: string; format: Format; model: DocumentModel }
  | { id: string; name: string; error: { code: string; params: Record<string, string | number> } };

export type Request =
  | { type: 'init' }
  | { type: 'add'; files: Array<{ id: string; name: string; bytes: ArrayBuffer }> }
  | { type: 'remove'; id: string }
  | { type: 'read'; settings: ReadSettings }
  | { type: 'run'; options: Partial<Options>; decisions: Decision[] }
  | { type: 'write'; id: string; output: OutputKind }
  | { type: 'zip'; outputs: Record<string, OutputKind>; password?: string }
  | { type: 'map'; password?: string }
  | { type: 'source'; id: string }
  | { type: 'check'; text: string };

export interface WrittenFileMsg {
  name: string;
  bytes: ArrayBuffer;
  mime: string;
}

export interface ResponseMap {
  init: { ready: true };
  add: { ok: true };
  remove: { ok: true };
  read: { outcomes: ReadOutcome[] };
  run: { result: BatchResult; ids: string[] };
  write: WrittenFileMsg;
  zip: WrittenFileMsg;
  map: { json: string };
  source: { bytes: ArrayBuffer; result: DocumentResult; format: Format };
  check: { leaks: Leak[] };
}

export type Envelope = { id: number; request: Request };
export type Reply =
  | { id: number; ok: true; data: unknown }
  | {
      id: number;
      ok: false;
      error: { code: string; params?: Record<string, string | number>; message?: string };
    };
