import { BROWSER_LIMITS, type Limits } from '@anonimizator/formats';

export interface SavedFile {
  name: string;
  bytes: ArrayBuffer | Uint8Array;
  mime: string;
}

export interface InputFile {
  id: string;
  name: string;
  size: number;
  bytes: ArrayBuffer;
}

/** Environment the tool runs in: file limits and how results are saved. */
export interface Platform {
  limits: Limits;
  /** Saves or downloads a file. Returns a user-facing name of where it went. */
  save(file: SavedFile): Promise<string | undefined>;
}

export function download(file: SavedFile): void {
  const blob = new Blob([file.bytes as BlobPart], { type: file.mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export const webPlatform: Platform = {
  limits: BROWSER_LIMITS,
  async save(file) {
    download(file);
    return file.name;
  },
};

let counter = 0;
export function newId(): string {
  counter++;
  return `f${Date.now().toString(36)}${counter}`;
}
