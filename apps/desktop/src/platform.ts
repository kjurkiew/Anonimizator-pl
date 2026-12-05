import { DESKTOP_LIMITS, sanitizeFileName } from '@anonimizator/formats';
import { newId, type InputFile, type Platform, type SavedFile } from '@anonimizator/ui';
import { invoke } from '@tauri-apps/api/core';
import { open, save } from '@tauri-apps/plugin-dialog';
import { readDir, readFile, writeFile } from '@tauri-apps/plugin-fs';
import { openUrl } from '@tauri-apps/plugin-opener';

const RELEASES = 'https://github.com/kjurkiew/Anonimizator-pl/releases';
const SUPPORTED = /\.(docx|odt|pdf|txt|md|doc)$/i;

function bytesOf(f: SavedFile): Uint8Array {
  return f.bytes instanceof Uint8Array ? f.bytes : new Uint8Array(f.bytes);
}

function baseName(path: string): string {
  return path.split(/[\\/]/).pop() ?? path;
}

async function load(path: string): Promise<InputFile> {
  const data = await readFile(path);
  const bytes = data.buffer.slice(
    data.byteOffset,
    data.byteOffset + data.byteLength,
  ) as ArrayBuffer;
  return { id: newId(), name: baseName(path), size: bytes.byteLength, bytes, path };
}

export const desktopPlatform: Platform = {
  kind: 'desktop',
  limits: DESKTOP_LIMITS,

  async save(file, source) {
    const target = await save({
      defaultPath: source?.path ? undefined : file.name,
      title: file.name,
    });
    if (!target) return undefined;
    await writeFile(target, bytesOf(file));
    return target;
  },

  async pickFiles() {
    const picked = await open({
      multiple: true,
      directory: false,
      filters: [{ name: 'Dokumenty', extensions: ['docx', 'odt', 'pdf', 'txt', 'md'] }],
    });
    const paths = Array.isArray(picked) ? picked : picked ? [picked] : [];
    return Promise.all(paths.map(load));
  },

  async pickFolder() {
    const dir = await open({ directory: true, multiple: false, recursive: true });
    if (!dir || Array.isArray(dir)) return [];
    const out: InputFile[] = [];
    const walk = async (path: string, depth: number) => {
      for (const e of await readDir(path)) {
        const full = `${path}${path.endsWith('/') || path.endsWith('\\') ? '' : path.includes('\\') ? '\\' : '/'}${e.name}`;
        if (e.isDirectory && depth < 5) await walk(full, depth + 1);
        else if (e.isFile && SUPPORTED.test(e.name) && !/\.anon\./i.test(e.name))
          out.push(await load(full));
      }
    };
    await walk(dir, 0);
    return out;
  },

  async saveNextToOriginal(files) {
    let n = 0;
    for (const { file, source } of files) {
      if (!source.path) continue;
      // Raw body avoids JSON-encoding large files; header values must be ASCII, so they are URI-encoded.
      await invoke('save_next_to', bytesOf(file), {
        headers: {
          'x-original': encodeURIComponent(source.path),
          'x-name': encodeURIComponent(sanitizeFileName(file.name)),
        },
      });
      n++;
    }
    return n;
  },

  async openReleases() {
    await openUrl(RELEASES);
  },
};
