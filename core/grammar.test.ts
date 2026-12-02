import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkOrder, findExamples, pointForPart, shuffle, shuffledOptions, tagMatches, type BuildQ, type Grammar } from './grammar';
import type { Vocab } from './types';

const grammar: Grammar = JSON.parse(readFileSync(new URL('../data/grammar.json', import.meta.url), 'utf8'));
const breakdown = JSON.parse(readFileSync(new URL('../data/breakdown.json', import.meta.url), 'utf8'));
const vocab: Vocab = JSON.parse(readFileSync(new URL('../data/vocab.json', import.meta.url), 'utf8'));
const points = grammar.points;

function seeded(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

describe('grammar data', () => {
  it('has 30 points with unique ids and full content', () => {
    expect(points).toHaveLength(30);
    expect(new Set(points.map((p) => p.id)).size).toBe(30);
    for (const p of points) {
      expect(p.explain.length, p.id).toBeGreaterThan(0);
      expect(p.examples.length, p.id).toBeGreaterThanOrEqual(3);
      expect(p.understand, p.id).toHaveLength(5);
      expect(p.make, p.id).toHaveLength(5);
    }
  });

  it('has valid answers', () => {
    for (const p of points) {
      for (const q of [...p.understand, ...p.make]) {
        if ('kind' in q && q.kind === 'build') {
          expect(q.answer.length, q.en).toBeGreaterThan(1);
          for (const alt of q.alt ?? []) expect([...alt].sort(), q.en).toEqual([...q.answer].sort());
          for (const x of q.extra) expect(q.answer, q.en).not.toContain(x);
        } else {
          expect(q.answer, q.ko).toBeGreaterThanOrEqual(0);
          expect(q.answer, q.ko).toBeLessThan(q.options.length);
          expect(new Set(q.options).size, q.ko).toBe(q.options.length);
        }
        if ('kind' in q && q.kind === 'choose') expect(q.ko, q.ko).toContain('___');
      }
    }
  });

  it('every point matches parts in the sentence breakdowns', () => {
    // Rare spellings (-아요, -아서) are kept as tags in case the analyser uses them, so count per point.
    const parts = Object.values(breakdown as Record<string, { p: { f: string; g: string; id?: string }[] }[]>).flatMap((ws) => ws.flatMap((w) => w.p));
    for (const p of points) expect(parts.filter((x) => p.tags.some((t) => tagMatches(t, x))).length, p.id).toBeGreaterThanOrEqual(50);
  });
});

describe('pointForPart', () => {
  it('links grammar pieces and leaves look-alike words alone', () => {
    expect(pointForPart({ f: '-어서', g: 'because; and then' }, points)?.id).toBe('aseo');
    expect(pointForPart({ f: '이', g: 'subject marker' }, points)?.id).toBe('topic-subject');
    expect(pointForPart({ f: '안', g: 'not', id: 'w080' }, points)?.id).toBe('negation');
    expect(pointForPart({ f: '안', g: 'inside', id: 'w276' }, points)).toBeUndefined();
    expect(pointForPart({ f: '이', g: 'this', id: 'w022' }, points)).toBeUndefined();
    expect(pointForPart({ f: '면', g: 'cotton' }, points)).toBeUndefined();
    expect(pointForPart({ f: '이', g: '(with 되다/아니다) marks what something becomes' }, points)).toBeUndefined();
  });

  it('tells the three uses of 보다 apart, and 말다 (do not) from 말고 (instead of)', () => {
    expect(pointForPart({ f: '보다', g: 'than' }, points)?.id).toBe('boda');
    expect(pointForPart({ f: '보다', g: '(-아/어 보다) try doing', id: 'w041' }, points)?.id).toBe('a-boda');
    expect(pointForPart({ f: '보다', g: 'to see, watch; to meet', id: 'w041' }, points)).toBeUndefined();
    expect(pointForPart({ f: '말다', g: "(-지 말다) don't" }, points)?.id).toBe('ji-mara');
    expect(pointForPart({ f: '말다', g: '(N 말고) not N, instead of N' }, points)).toBeUndefined();
    expect(pointForPart({ f: '때', g: 'time, when', id: 'w1222' }, points)?.id).toBe('l-ttae');
    expect(pointForPart({ f: '전', g: 'jeon (Korean pancake)', id: 'w1318' }, points)).toBeUndefined();
  });
});

describe('findExamples', () => {
  const sentences = new Map<string, { ko: string; en: string }>();
  for (const e of vocab.entries)
    for (const s of e.senses) s.examples.forEach((ex, i) => sentences.set(`${e.id}:${s.id}:${i}`, ex));

  it('finds short real sentences, without the patterns to avoid', () => {
    const go = points.find((p) => p.id === 'go')!;
    const found = findExamples(go, breakdown, sentences, 4);
    expect(found).toHaveLength(4);
    for (const f of found) {
      expect(f.ko).toContain(f.word);
      expect(f.ko).not.toMatch(/고 (싶|있)/);
    }
  });

  it('puts preferred sentences first', () => {
    const aseo = points.find((p) => p.id === 'aseo')!;
    const all = findExamples(aseo, breakdown, sentences, 50);
    const wanted = all[all.length - 1].key;
    expect(findExamples(aseo, breakdown, sentences, 4, (k) => (k === wanted ? 1 : 0))[0].key).toBe(wanted);
  });

  it('only uses sentences with a required piece (future -ㄹ only with 거예요)', () => {
    const future = points.find((p) => p.id === 'l-geoyeyo')!;
    const found = findExamples(future, breakdown, sentences, 20);
    expect(found.length).toBeGreaterThan(3);
    for (const f of found) expect(f.ko).toMatch(/거예|거야/);
  });

  it('leaves out excluded forms (no past tense under the present ending)', () => {
    const now = points.find((p) => p.id === 'ayo-eoyo')!;
    for (const f of findExamples(now, breakdown, sentences, 20)) expect(f.word, f.ko).not.toMatch(/[었았였했]/);
  });
});

describe('practice helpers', () => {
  const q: BuildQ = { kind: 'build', en: '', answer: ['a', 'b', 'c'], alt: [['b', 'a', 'c']], extra: ['x'], why: '' };

  it('accepts the answer and listed alternatives only', () => {
    expect(checkOrder(['a', 'b', 'c'], q)).toBe(true);
    expect(checkOrder(['b', 'a', 'c'], q)).toBe(true);
    expect(checkOrder(['c', 'b', 'a'], q)).toBe(false);
    expect(checkOrder(['a', 'b'], q)).toBe(false);
    expect(checkOrder(['a', 'x', 'c'], q)).toBe(false);
  });

  it('shuffles without losing items and tracks the answer', () => {
    const rand = seeded(7);
    expect(shuffle([1, 2, 3, 4, 5], rand).sort()).toEqual([1, 2, 3, 4, 5]);
    for (let i = 0; i < 20; i++) {
      const r = shuffledOptions(['right', 'b', 'c', 'd'], 0, rand);
      expect(r.options[r.answer]).toBe('right');
    }
  });
});
