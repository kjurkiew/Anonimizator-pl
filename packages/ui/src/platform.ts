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
  /** Full path on disk (desktop only), used to save results next to the original. */
  path?: string;
}

/** What differs between the web page and the desktop app. */
export interface Platform {
  kind: 'web' | 'desktop';
  limits: Limits;
  /** Saves or downloads a file. Returns a user-facing name of where it went. */
  save(file: SavedFile, source?: InputFile): Promise<string | undefined>;
  /** Desktop: pick a folder and return the supported files in it. */
  pickFolder?(): Promise<InputFile[]>;
  /** Desktop: open file dialog (drag and drop gives no paths in WebView). */
  pickFiles?(): Promise<InputFile[]>;
  /** Desktop: save each result next to its original. */
  saveNextToOriginal?(files: Array<{ file: SavedFile; source: InputFile }>): Promise<number>;
  openReleases?(): Promise<void>;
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
  kind: 'web',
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
