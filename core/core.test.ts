import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hashString, pickWord, slotKey } from './pick';
import { buildQuestion, conflicts } from './quiz';
import { emptyProgress, isLearned, planSession, Rating, review, State } from './srs';
import { allCards, type Vocab } from './types';

const vocab: Vocab = JSON.parse(readFileSync(new URL('../data/vocab.json', import.meta.url), 'utf8'));
const cards = allCards(vocab.entries);
const byLemma = (lemma: string, hom?: number) => cards.find((c) => c.entry.lemma === lemma && (hom === undefined || c.entry.homograph === hom))!;

// Deterministic random numbers for repeatable tests.
function seeded(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

describe('pickWord', () => {
  it('matches the widget formula (FNV-1a of local date + 3-minute slot)', () => {
    expect(hashString('')).toBe(0x811c9dc5);
    expect(hashString('a')).toBe(0xe40c292c);
    const d = new Date(2026, 10, 28, 14, 15);
    expect(slotKey(d)).toBe('2026-11-28T14:05');
    expect(pickWord(vocab.entries, d)).toBe(pickWord(vocab.entries, new Date(2026, 10, 28, 14, 17, 59)));
  });

  it('changes word every 3 minutes', () => {
    const ids = Array.from({ length: 20 }, (_, i) => pickWord(vocab.entries, new Date(2026, 10, 28, 9, i * 3)).id);
    expect(new Set(ids).size).toBeGreaterThan(12);
  });
});

describe('quiz distractors never include another correct answer', () => {
  it('excludes other words spelled the same (배 pear vs belly vs boat)', () => {
    const pear = byLemma('배', 2);
    expect(conflicts(pear, byLemma('배', 1))).toBe(true);
    expect(conflicts(pear, byLemma('배', 3))).toBe(true);
  });

  it('excludes synonyms and linked words (저 / 나, 감사합니다 / 고맙다, 미안하다 / 죄송합니다)', () => {
    expect(conflicts(byLemma('저', 1), byLemma('나'))).toBe(true);
    expect(conflicts(byLemma('감사합니다'), byLemma('고맙다'))).toBe(true);
    expect(conflicts(byLemma('미안하다'), byLemma('죄송합니다'))).toBe(true);
  });

  it('builds 4 distinct options with exactly one right answer, for every card and direction', () => {
    const rng = seeded(42);
    for (const card of cards) {
      for (const dir of ['ko-en', 'en-ko'] as const) {
        const q = buildQuestion(card, cards, dir, rng);
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.answerIndex).toBeGreaterThanOrEqual(0);
        // No wrong option may belong to a card that conflicts with the asked card.
        q.options.forEach((opt, i) => {
          if (i === q.answerIndex) return;
          const owners = cards.filter((c) => (dir === 'ko-en' ? c.sense.gloss.join(', ') : c.entry.lemma) === opt);
          expect(owners.some((o) => conflicts(card, o)), `${card.key} ${dir}: "${opt}"`).toBe(false);
        });
      }
    }
  });
});

describe('spaced repetition', () => {
  const now = new Date(2026, 10, 28, 9);

  it('offers 10 new cards a day in course order, then none', () => {
    let p = emptyProgress();
    const s = planSession(cards, p, now);
    expect(s.due).toHaveLength(0);
    expect(s.fresh.map((c) => c.entry.order)).toEqual([...s.fresh.map((c) => c.entry.order)].sort((a, b) => a - b));
    expect(s.fresh).toHaveLength(10);
    for (const c of s.fresh) p = review(p, c.key, Rating.Good, now);
    expect(planSession(cards, p, now).fresh).toHaveLength(0);
    expect(p.days['2026-11-28']).toEqual({ new: 10, reviews: 0 });
  });

  it('brings a forgotten card back soon and a known card back later', () => {
    const key = cards[0].key;
    let p = review(emptyProgress(), key, Rating.Good, now);
    const later = new Date(now.getTime() + 60 * 60 * 1000);
    p = review(p, key, Rating.Good, new Date(p.cards[key].due));
    const goodDue = new Date(p.cards[key].due);
    const forgot = review(p, key, Rating.Again, later);
    expect(new Date(forgot.cards[key].due) < goodDue).toBe(true);
    expect(forgot.cards[key].lapses + forgot.cards[key].reps).toBeGreaterThan(p.cards[key].reps);
  });

  it('counts a word as learned only when all its meanings reach Review', () => {
    const ne = vocab.entries.find((e) => e.lemma === '네')!;
    let p = emptyProgress();
    let t = now;
    // Answer each meaning correctly until it graduates.
    for (const s of ne.senses.slice(0, 2)) {
      for (let i = 0; i < 4 && p.cards[`${ne.id}:${s.id}`]?.state !== State.Review; i++) {
        p = review(p, `${ne.id}:${s.id}`, Rating.Good, t);
        t = new Date(p.cards[`${ne.id}:${s.id}`].due);
      }
    }
    expect(isLearned(ne, p)).toBe(false);
    const last = `${ne.id}:${ne.senses[2].id}`;
    for (let i = 0; i < 4 && p.cards[last]?.state !== State.Review; i++) {
      p = review(p, last, Rating.Good, t);
      t = new Date(p.cards[last].due);
    }
    expect(isLearned(ne, p)).toBe(true);
  });
});
