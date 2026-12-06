import { decryptJson, encryptJson, isEncrypted, WrongPasswordError } from './map';
import { CATEGORY_OF, type Decision, type EntityType } from './types';

/**
 * A list of phrases kept between sessions: names of clients, projects and suppliers to hide, and
 * words that are not personal data. Applied as "hide" and "ignore" decisions before detection
 * results are used (ADR 0008).
 */
export interface CustomList {
  format: 'anonimizator-custom-list';
  version: 1;
  hide: Array<{ text: string; type: EntityType }>;
  ignore: string[];
}

export const LIST_FORMAT = 'anonimizator-custom-list';
export const LIST_EXTENSION = '.lista.json';

export class InvalidListError extends Error {
  constructor() {
    super('invalid-list');
    this.name = 'InvalidListError';
  }
}

export function emptyList(): CustomList {
  return { format: LIST_FORMAT, version: 1, hide: [], ignore: [] };
}

const key = (s: string) => s.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pl');

/** Merges decisions into a list. Later entries replace earlier ones with the same text. */
export function mergeList(list: CustomList, decisions: Decision[]): CustomList {
  const hide = new Map(list.hide.map((h) => [key(h.text), h]));
  const ignore = new Map(list.ignore.map((t) => [key(t), t.trim()]));
  for (const d of decisions) {
    if (d.kind === 'hide' && d.text.trim()) {
      hide.set(key(d.text), { text: d.text.trim(), type: d.type });
      ignore.delete(key(d.text));
    } else if (d.kind === 'ignore' && d.text.trim()) {
      ignore.set(key(d.text), d.text.trim());
      hide.delete(key(d.text));
    }
  }
  return { ...emptyList(), hide: [...hide.values()], ignore: [...ignore.values()] };
}

export function listToDecisions(list: CustomList): Decision[] {
  return [
    ...list.hide.map((h): Decision => ({ kind: 'hide', text: h.text, type: h.type })),
    ...list.ignore.map((text): Decision => ({ kind: 'ignore', text })),
  ];
}

export function parseList(value: unknown): CustomList {
  const v = value as CustomList;
  if (!v || v.format !== LIST_FORMAT || !Array.isArray(v.hide) || !Array.isArray(v.ignore))
    throw new InvalidListError();
  for (const h of v.hide) {
    if (!h || typeof h.text !== 'string' || !(h.type in CATEGORY_OF)) throw new InvalidListError();
  }
  if (v.ignore.some((t) => typeof t !== 'string')) throw new InvalidListError();
  return mergeList(emptyList(), listToDecisions(v));
}

/** Reads a list file, plain or encrypted. A password is required for an encrypted one. */
export async function readList(json: string, password?: string): Promise<CustomList> {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new InvalidListError();
  }
  if (isEncrypted(value)) {
    if (value.format !== LIST_FORMAT) throw new InvalidListError();
    if (!password) throw new WrongPasswordError();
    return parseList(await decryptJson(value, password));
  }
  return parseList(value);
}

/** Whether a list file is encrypted, so the UI can ask for a password first. */
export function isEncryptedList(json: string): boolean {
  try {
    return isEncrypted(JSON.parse(json));
  } catch {
    return false;
  }
}

export async function serializeList(
  list: CustomList,
  password?: string,
  iterations?: number,
): Promise<string> {
  const body = password ? await encryptJson(LIST_FORMAT, list, password, iterations) : list;
  return JSON.stringify(body, null, 2);
}
