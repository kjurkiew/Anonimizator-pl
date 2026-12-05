import pl from './pl.json';

type Dict = Record<string, unknown>;
const plural = new Intl.PluralRules('pl');

function lookup(key: string): unknown {
  return key
    .split('.')
    .reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Dict)[k] : undefined), pl);
}

/** Polish plural form of a word stored as { one, few, many }: 1 obraz, 2–4 obrazy, 5 obrazów. */
export function pluralize(key: string, n: number): string {
  const forms = lookup(key) as Record<string, string> | undefined;
  if (!forms) return key;
  const cat = plural.select(n);
  return forms[cat] ?? forms.many ?? forms.other ?? key;
}

/** Translates a key and interpolates {params}. Missing keys return the key itself. */
export function t(key: string, params: Record<string, string | number> = {}): string {
  const v = lookup(key);
  if (typeof v !== 'string') return key;
  return v.replace(/\{(\w+)\}/g, (_, k: string) =>
    params[k] !== undefined ? String(params[k]) : `{${k}}`,
  );
}

export const messages = pl;
