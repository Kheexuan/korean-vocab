import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { placeholders, textKeys } from './i18n-keys';
import { ZH } from './i18n-zh';

const source = readFileSync(new URL('./main.ts', import.meta.url), 'utf8');
const keys = textKeys(source);

describe('app text', () => {
  it('finds the keys in the source', () => {
    expect(keys.has('Mark as learned')).toBe(true);
    expect(keys.has("I don't know")).toBe(true);
    expect(keys.has('{n} more answers to go')).toBe(true);
    expect(keys.size).toBeGreaterThan(250);
  });

  it('has Chinese for every key, with the same placeholders', () => {
    const missing = [...keys].filter((k) => !ZH[k]);
    expect(missing).toEqual([]);
    for (const k of keys) expect(placeholders(ZH[k]), k).toBe(placeholders(k));
  });

  it('has no Chinese text for keys the app no longer uses', () => {
    expect(Object.keys(ZH).filter((k) => !keys.has(k))).toEqual([]);
  });
});
