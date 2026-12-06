import type { PiiMap } from './types';

/** Encrypted map file. Key: PBKDF2-SHA256 (600 000 iterations) from the password; cipher: AES-256-GCM. */
export type EncryptedMap = EncryptedFile<'anonimizator-pii-map'>;

export const PBKDF2_ITERATIONS = 600_000;
export const MAP_EXTENSION = '.mapa-pii.json';

function b64(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function unb64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deriveKey(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/** Encrypted JSON file: the same envelope for the map and the custom list. */
export interface EncryptedFile<F extends string> {
  format: F;
  version: 1;
  encrypted: true;
  kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string };
  cipher: { name: 'AES-GCM'; iv: string };
  data: string;
}

/** Encrypts any JSON value with a password (PBKDF2-SHA256 + AES-256-GCM). */
export async function encryptJson<F extends string>(
  format: F,
  value: unknown,
  password: string,
  iterations = PBKDF2_ITERATIONS,
): Promise<EncryptedFile<F>> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, iterations);
  const plain = new TextEncoder().encode(JSON.stringify(value));
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      plain as BufferSource,
    ),
  );
  return {
    format,
    version: 1,
    encrypted: true,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations, salt: b64(salt) },
    cipher: { name: 'AES-GCM', iv: b64(iv) },
    data: b64(cipher),
  };
}

/** Decrypts a file made by {@link encryptJson}. Throws {@link WrongPasswordError}. */
export async function decryptJson(file: EncryptedFile<string>, password: string): Promise<unknown> {
  const key = await deriveKey(password, unb64(file.kdf.salt), file.kdf.iterations);
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: unb64(file.cipher.iv) as BufferSource },
      key,
      unb64(file.data) as BufferSource,
    );
  } catch {
    throw new WrongPasswordError();
  }
  return JSON.parse(new TextDecoder().decode(plain));
}

export async function encryptMap(
  map: PiiMap,
  password: string,
  iterations = PBKDF2_ITERATIONS,
): Promise<EncryptedMap> {
  return encryptJson('anonimizator-pii-map', map, password, iterations);
}

export class WrongPasswordError extends Error {
  constructor() {
    super('wrong-password');
    this.name = 'WrongPasswordError';
  }
}

export class InvalidMapError extends Error {
  constructor(message = 'invalid-map') {
    super(message);
    this.name = 'InvalidMapError';
  }
}

export function isEncrypted(value: unknown): value is EncryptedFile<string> {
  return (
    !!value && typeof value === 'object' && (value as EncryptedFile<string>).encrypted === true
  );
}

export function isEncryptedMap(value: unknown): value is EncryptedMap {
  return !!value && typeof value === 'object' && (value as EncryptedMap).encrypted === true;
}

export async function decryptMap(file: EncryptedMap, password: string): Promise<PiiMap> {
  return parsePlainMap(await decryptJson(file, password));
}

export function parsePlainMap(value: unknown): PiiMap {
  const m = value as PiiMap;
  if (!m || m.format !== 'anonimizator-pii-map' || !Array.isArray(m.entries))
    throw new InvalidMapError();
  for (const e of m.entries) {
    if (typeof e.tag !== 'string' || typeof e.original !== 'string') throw new InvalidMapError();
  }
  return m;
}

/** Reads a map file (plain or encrypted). Password is required for encrypted maps. */
export async function readMap(json: string, password?: string): Promise<PiiMap> {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new InvalidMapError();
  }
  if (isEncryptedMap(value)) {
    if (!password) throw new WrongPasswordError();
    return decryptMap(value, password);
  }
  return parsePlainMap(value);
}

/** Serialises a map for download, encrypting it when a password is given. */
export async function serializeMap(map: PiiMap, password?: string): Promise<string> {
  const body = password ? await encryptMap(map, password) : map;
  return JSON.stringify(body, null, 2);
}

/** Merges maps from several documents into one, keeping the first entry for each tag. */
export function mergeMaps(maps: PiiMap[]): PiiMap {
  const seen = new Map<string, PiiMap['entries'][number]>();
  for (const m of maps) for (const e of m.entries) if (!seen.has(e.tag)) seen.set(e.tag, e);
  return {
    format: 'anonimizator-pii-map',
    version: 1,
    createdAt: new Date().toISOString(),
    entries: [...seen.values()],
  };
}
