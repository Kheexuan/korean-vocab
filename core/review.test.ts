import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { exportReview, nextToReview, reviewSentences, type Reviews } from './review';
import type { Vocab } from './types';

const vocab: Vocab = JSON.parse(readFileSync(new URL('../data/vocab.json', import.meta.url), 'utf8'));
const entries = vocab.entries;
const now = new Date(2026, 11, 2, 12);

describe('native-speaker review', () => {
  it('lists every example and conversation line of a word, with breakdown keys', () => {
    const e = entries.find((x) => x.senses.some((s) => s.dialogues?.length))!;
    const list = reviewSentences(e);
    const lines = e.senses.reduce((n, s) => n + s.examples.length + (s.dialogues ?? []).reduce((m, d) => m + d.lines.length, 0), 0);
    expect(list).toHaveLength(lines);
    expect(list[0].key).toBe(`${e.id}:${e.senses[0].id}:0`);
    expect(list.some((s) => /:d0:0$/.test(s.key))).toBe(true);
  });

  it('goes through words in order, skipping approved, reviewed and skipped ones', () => {
    const [a, b, c] = entries.filter((e) => e.review !== 'approved');
    const reviews: Reviews = { [a.id]: { ok: true, flagged: [], at: now.toISOString() } };
    expect(nextToReview(entries, {})?.id).toBe(a.id);
    expect(nextToReview(entries, reviews)?.id).toBe(b.id);
    expect(nextToReview(entries, reviews, new Set([b.id]))?.id).toBe(c.id);
  });

  it('exports approved words and flagged sentences with their text', () => {
    const [a, b] = entries;
    const bad = reviewSentences(b)[1];
    const out = exportReview(
      entries,
      {
        [a.id]: { ok: true, flagged: [], at: now.toISOString() },
        [b.id]: { ok: false, flagged: [bad.key], note: 'Sounds stiff', at: now.toISOString() },
        gone: { ok: true, flagged: [], at: now.toISOString() },
      },
      now,
    );
    expect(out.kind).toBe('korean-vocab-review');
    expect(out.approved).toEqual([a.id]);
    expect(out.flagged).toEqual([{ id: b.id, lemma: b.lemma, note: 'Sounds stiff', sentences: [bad] }]);
  });
});
