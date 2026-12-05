/**
 * Dictionary loader. Data ships as ES modules (gzip + base64) and is loaded with import(),
 * so the page never needs fetch() and works under `connect-src 'none'`.
 */
export type DictionaryName =
  'first-names-m' | 'first-names-f' | 'surnames' | 'common-word-surnames' | 'cities' | 'streets';

const LOADERS: Record<DictionaryName, () => Promise<{ default: string }>> = {
  'first-names-m': () => import('./generated/first-names-m.js'),
  'first-names-f': () => import('./generated/first-names-f.js'),
  surnames: () => import('./generated/surnames.js'),
  'common-word-surnames': () => import('./generated/common-word-surnames.js'),
  cities: () => import('./generated/cities.js'),
  streets: () => import('./generated/streets.js'),
};

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function gunzip(bytes: Uint8Array): Promise<string> {
  const stream = new Blob([bytes as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

export async function loadList(name: DictionaryName): Promise<string[]> {
  const mod = await LOADERS[name]();
  const text = await gunzip(base64ToBytes(mod.default));
  return text.split('\n').filter(Boolean);
}

export interface RawDictionaries {
  firstNamesM: string[];
  firstNamesF: string[];
  surnames: string[];
  commonWordSurnames: string[];
  /** Lines in the form "Kraków|Krakowa|Krakowie". */
  cities: string[];
  streets: string[];
}

let cache: Promise<RawDictionaries> | undefined;

/** Loads all dictionaries once. */
export function loadAll(): Promise<RawDictionaries> {
  cache ??= (async () => {
    const [firstNamesM, firstNamesF, surnames, commonWordSurnames, cities, streets] =
      await Promise.all([
        loadList('first-names-m'),
        loadList('first-names-f'),
        loadList('surnames'),
        loadList('common-word-surnames'),
        loadList('cities'),
        loadList('streets'),
      ]);
    return { firstNamesM, firstNamesF, surnames, commonWordSurnames, cities, streets };
  })();
  return cache;
}
