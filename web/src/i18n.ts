// The app's own text in the chosen language. Keys are the English text itself (with {name}
// placeholders), so the English needs no table; other languages map English → their text.
// Only literal keys may be passed to t()/tn()/tk(): a test reads them from the source to check
// every language has every key.
import type { Lang } from '../../core/lang';

let current: Lang = 'en';
let table: Record<string, string> = {};

export function lang(): Lang {
  return current;
}

/** Switches language. Non-English tables are loaded only when needed. */
export async function setLang(l: Lang): Promise<void> {
  current = l;
  table = l === 'zh' ? (await import('./i18n-zh')).ZH : {};
  document.documentElement.lang = l === 'zh' ? 'zh-Hans' : 'en';
}

function fill(text: string, vars?: Record<string, string | number>): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? (typeof vars[k] === 'number' ? (vars[k] as number).toLocaleString() : String(vars[k])) : m));
}

/** The language being learned, as {language} in app text: [English text, Chinese text]. */
let courseNames: [string, string] = ['Korean', '韩语'];
export function setCourseNames(en: string, zh: string): void {
  courseNames = [en, zh];
}

/** Text for `key` in the current language; numbers in `vars` get thousands separators. */
export function t(key: string, vars?: Record<string, string | number>): string {
  return fill(table[key] ?? key, { language: current === 'zh' ? courseNames[1] : courseNames[0], ...vars });
}

/** Singular or plural English key, picked by `n` (passed as {n}). */
export function tn(n: number, one: string, many: string, vars?: Record<string, string | number>): string {
  return t(n === 1 ? one : many, { n, ...vars });
}

/** Marks a literal as a key without translating it now (for constants translated at render time). */
export const tk = (key: string): string => key;

/** Dates in the current language. */
export function dateText(d: Date, opts: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(current === 'zh' ? 'zh-CN' : 'en-GB', opts).format(d);
}
