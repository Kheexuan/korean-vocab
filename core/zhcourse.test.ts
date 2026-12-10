// Completeness of the Chinese course (data/courses/zh/). Skipped until the course has data.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Levels, Vocab } from './types';

const dir = new URL('../data/courses/zh/', import.meta.url);
const has = existsSync(new URL('vocab.json', dir));
const load = <T>(f: string): T => JSON.parse(readFileSync(new URL(f, dir), 'utf8'));

describe.skipIf(!has)('Chinese course data', () => {
  const vocab = has ? load<Vocab>('vocab.json') : { meta: { version: '' }, entries: [] };
  const levels = has ? load<Levels>('levels.json') : { tiers: [], units: [] };
  const breakdown = has && existsSync(new URL('breakdown.json', dir)) ? load<Record<string, unknown[]>>('breakdown.json') : {};
  const plan: { id: number; words: string }[] = ['hsk1-units.json', 'hsk2-units.json', 'hsk3-units.json']
    .map((f) => new URL(`../tools/hsk/${f}`, import.meta.url))
    .filter((u) => existsSync(u))
    .flatMap((u) => JSON.parse(readFileSync(u, 'utf8')));

  it('has every HSK word of each unit that is in the course', () => {
    const shapes = new Map<string, number[]>();
    for (const e of vocab.entries) for (const w of [e.lemma, ...(e.forms ?? [])]) shapes.set(w, [...(shapes.get(w) ?? []), e.unit]);
    const missing = plan
      .filter((u) => levels.units.some((x) => x.id === u.id))
      .flatMap((u) => u.words.split(' ').filter((w) => !shapes.get(w)?.includes(u.id)).map((w) => `${u.id}:${w}`));
    expect(missing).toEqual([]);
  });

  it('gives every meaning 2 examples and 1 conversation, all with pinyin and English', () => {
    const bad: string[] = [];
    for (const e of vocab.entries)
      for (const s of e.senses) {
        if (s.examples.length !== 2 || s.dialogues?.length !== 1) bad.push(`${e.id}:${s.id} count`);
        for (const x of [...s.examples, ...(s.dialogues ?? []).flatMap((d) => d.lines)]) if (!x.rom || !x.en) bad.push(`${e.id}:${s.id} ${x.ko}`);
      }
    expect(bad).toEqual([]);
  });

  it('has a word-by-word breakdown for every sentence', () => {
    const missing: string[] = [];
    for (const e of vocab.entries)
      for (const s of e.senses) {
        s.examples.forEach((_, i) => !breakdown[`${e.id}:${s.id}:${i}`] && missing.push(`${e.id}:${s.id}:${i}`));
        s.dialogues?.forEach((d, di) => d.lines.forEach((_, li) => !breakdown[`${e.id}:${s.id}:d${di}:${li}`] && missing.push(`${e.id}:${s.id}:d${di}:${li}`)));
      }
    expect(missing).toEqual([]);
  });
});

describe.skipIf(!has || !existsSync(new URL('grammar.json', dir)))('Chinese grammar', () => {
  it('tags only words that are in the course', () => {
    const ids = new Set(load<Vocab>('vocab.json').entries.map((e) => e.id));
    const grammar = load<{ points: { id: string; tags: { id?: string }[] }[] }>('grammar.json');
    expect(grammar.points.flatMap((p) => p.tags.filter((t) => !t.id || !ids.has(t.id)).map(() => p.id))).toEqual([]);
  });
});
