import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hashString, pickWord, slotKey } from './pick';
import { buildQuestion, buildSentenceQuestion, checkTyped, conflicts, pickMode, typedHint, unitTopics } from './quiz';
import { emptyProgress, isChecked, isMastered, isMature, knownWordIds, planSession, Rating, review, setLearned, State } from './srs';
import { allCards, dialogueExample, type Levels, type Vocab } from './types';

const vocab: Vocab = JSON.parse(readFileSync(new URL('../data/vocab.json', import.meta.url), 'utf8'));
const levels: Levels = JSON.parse(readFileSync(new URL('../data/levels.json', import.meta.url), 'utf8'));
const cards = allCards(vocab.entries);
const topics = unitTopics(levels.units);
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
    // Which cards show each option text, built once instead of scanning every card per option.
    const ownersOf = { 'ko-en': new Map<string, typeof cards>(), 'en-ko': new Map<string, typeof cards>() };
    for (const c of cards)
      for (const [dir, text] of [['ko-en', c.sense.gloss.join(', ')], ['en-ko', c.entry.lemma]] as const) {
        const m = ownersOf[dir];
        if (!m.has(text)) m.set(text, []);
        m.get(text)!.push(c);
      }
    for (const card of cards) {
      for (const dir of ['ko-en', 'en-ko'] as const) {
        const q = buildQuestion(card, cards, dir, rng, 4, topics);
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.answerIndex).toBeGreaterThanOrEqual(0);
        // No wrong option may belong to a card that conflicts with the asked card.
        q.options.forEach((opt, i) => {
          if (i === q.answerIndex) return;
          const owners = ownersOf[dir].get(opt) ?? [];
          expect(owners.some((o) => conflicts(card, o)), `${card.key} ${dir}: "${opt}"`).toBe(false);
        });
      }
    }
  }, 900_000); // checks every card against every other: grows with the word list (and is slow on a busy machine)
});

describe('quiz distractors are close in meaning', () => {
  it('groups units by topic words in their titles', () => {
    const body = (id: number) => [...topics.get(id)!];
    expect(body(13)).toContain('body'); // Body & health
    expect(body(87)).toContain('body'); // Body & wellbeing
    expect(body(23)).not.toContain('thing'); // "things" is too generic to link topics
  });

  it('takes most wrong options from the same unit or topic, with the same part of speech', () => {
    const rng = seeded(7);
    let near = 0;
    let total = 0;
    for (const card of cards) {
      const q = buildQuestion(card, cards, 'ko-en', rng, 4, topics);
      const t = topics.get(card.entry.unit)!;
      q.options.forEach((opt, i) => {
        if (i === q.answerIndex) return;
        const owner = cards.find((c) => c.sense.gloss.join(', ') === opt)!;
        total++;
        const sameTopic = owner.entry.unit === card.entry.unit || [...topics.get(owner.entry.unit)!].some((w) => t.has(w));
        if (owner.entry.pos === card.entry.pos && sameTopic) near++;
      });
    }
    // Small units can run out of same-type words, so a few fall back to nearby units.
    expect(near / total).toBeGreaterThan(0.75);
  }, 900_000); // grows with the word list

  it('a body word gets body-related wrong options (피부 skin)', () => {
    const q = buildQuestion(byLemma('피부'), cards, 'ko-en', seeded(1), 4, topics);
    const units = q.options.filter((_, i) => i !== q.answerIndex).map((o) => cards.find((c) => c.sense.gloss.join(', ') === o)!.entry.unit);
    const bodyUnits = new Set([13, 45, 87]);
    expect(units.every((u) => bodyUnits.has(u))).toBe(true);
  });
});

describe('sentence questions', () => {
  it('asks for the translation of the whole sentence, with 4 distinct options, for every card', () => {
    const rng = seeded(11);
    // Which cards own each English sentence (built once: scanning every card per option is too slow).
    const ownersOf = new Map<string, typeof cards>();
    for (const c of cards) for (const e of [...c.sense.examples, ...(c.sense.dialogues ?? []).map(dialogueExample)]) {
      const list = ownersOf.get(e.en) ?? [];
      list.push(c);
      ownersOf.set(e.en, list);
    }
    for (const card of cards) {
      const contexts = [...card.sense.examples, ...(card.sense.dialogues ?? []).map(dialogueExample)];
      for (const ctx of contexts) {
        const fromDialogue = !card.sense.examples.includes(ctx);
        const q = buildSentenceQuestion(card, cards, ctx, rng, 4, topics, fromDialogue);
        expect(q.prompt).toBe(ctx.ko);
        expect(q.options[q.answerIndex]).toBe(ctx.en);
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        // Wrong options never come from a word that could also be right (homographs, synonyms).
        q.options.forEach((opt, i) => {
          if (i === q.answerIndex) return;
          const owners = ownersOf.get(opt) ?? [];
          expect(owners.some((o) => !conflicts(card, o)), `${card.key}: "${opt}"`).toBe(true);
        });
      }
    }
  }, 900_000); // every example of every card: grows with the word list

  it('uses sentences about the same topic (피부 skin → body words)', () => {
    const card = byLemma('피부');
    const q = buildSentenceQuestion(card, cards, card.sense.examples[0], seeded(3), 4, topics);
    const bodyUnits = new Set([13, 45, 87]);
    q.options.forEach((opt, i) => {
      if (i === q.answerIndex) return;
      const owner = cards.find((c) => c.sense.examples.some((e) => e.en === opt))!;
      expect(bodyUnits.has(owner.entry.unit), opt).toBe(true);
    });
  });
});

describe('spaced repetition', () => {
  const now = new Date(2026, 10, 28, 9);

  it('quizzes only the words the learner checked off', () => {
    let p = emptyProgress();
    expect(planSession(cards, p, now).fresh).toHaveLength(0);
    const bae = vocab.entries.find((e) => e.lemma === '배' && e.homograph === 2)!;
    const ne = vocab.entries.find((e) => e.lemma === '네')!;
    p = setLearned(p, bae.id, true, now);
    p = setLearned(p, ne.id, true, new Date(now.getTime() + 1000));
    const s1 = planSession(cards, p, now);
    // 배 (pear) has 1 meaning, 네 has 3: 4 cards, oldest check first.
    expect(s1.fresh.map((c) => c.key)).toEqual([`${bae.id}:s1`, `${ne.id}:s1`, `${ne.id}:s2`, `${ne.id}:s3`]);
    expect(isChecked(bae, p)).toBe(true);
    expect(knownWordIds(vocab.entries, p)).toEqual(expect.arrayContaining([bae.id, ne.id]));
    // Answering moves cards out of "not quizzed yet"; unchecking removes the word from the quiz.
    for (const c of s1.fresh) p = review(p, c.key, Rating.Good, now);
    expect(planSession(cards, p, now).fresh).toHaveLength(0);
    p = setLearned(p, ne.id, false, now);
    const muchLater = new Date(now.getTime() + 400 * 86400_000);
    expect(planSession(cards, p, muchLater).due.map((c) => c.entry.id)).toEqual([bae.id]);
  });

  it('caps a quiz at the chosen size', () => {
    let p = emptyProgress();
    for (const e of vocab.entries.slice(0, 40)) p = setLearned(p, e.id, true, now);
    p = { ...p, settings: { quizSize: 10 } };
    const s1 = planSession(cards, p, now);
    expect(s1.due.length + s1.fresh.length).toBe(10);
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

  it('counts a word as mastered only when all its meanings reach Review', () => {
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
    expect(isMastered(ne, p)).toBe(false);
    const last = `${ne.id}:${ne.senses[2].id}`;
    for (let i = 0; i < 4 && p.cards[last]?.state !== State.Review; i++) {
      p = review(p, last, Rating.Good, t);
      t = new Date(p.cards[last].due);
    }
    expect(isMastered(ne, p)).toBe(true);
  });

  it('switches to conversation examples once a card is answered right twice', () => {
    const key = cards[0].key;
    let p = review(emptyProgress(), key, Rating.Good, now);
    expect(isMature(key, p)).toBe(false);
    for (let i = 0; i < 4; i++) p = review(p, key, Rating.Good, new Date(p.cards[key].due));
    expect(isMature(key, p)).toBe(true);
  });
});

describe('streak', () => {
  it('counts consecutive active days, allowing today to be empty so far', async () => {
    const { streak } = await import('./srs');
    const p = emptyProgress();
    p.days = { '2026-11-25': { new: 1, reviews: 0 }, '2026-11-26': { new: 0, reviews: 3 }, '2026-11-27': { new: 2, reviews: 1 } };
    expect(streak(p, new Date(2026, 10, 28, 9))).toBe(3);
    p.days['2026-11-28'] = { new: 0, reviews: 1 };
    expect(streak(p, new Date(2026, 10, 28, 20))).toBe(4);
    expect(streak(p, new Date(2026, 10, 30, 9))).toBe(0);
  });
});

describe('listening questions', () => {
  const count = (isNew: boolean, listening: boolean) => {
    const rng = seeded(7);
    const n = { sentence: 0, 'en-ko': 0, listen: 0, write: 0 };
    for (let i = 0; i < 2000; i++) n[pickMode(isNew, listening, rng)]++;
    return n;
  };

  it('never asks a new word by sound alone', () => {
    expect(count(true, true)).toEqual({ sentence: 2000, 'en-ko': 0, listen: 0, write: 0 });
  });

  it('asks no listening questions when listening is switched off', () => {
    const n = count(false, false);
    expect(n.listen).toBe(0);
    expect(n.sentence).toBeGreaterThan(800);
    expect(n['en-ko']).toBeGreaterThan(800);
  });

  it('makes about 1 in 4 review questions a listening question', () => {
    const n = count(false, true);
    expect(n.listen).toBeGreaterThan(400);
    expect(n.listen).toBeLessThan(600);
    expect(n.sentence).toBeGreaterThan(600);
    expect(n['en-ko']).toBeGreaterThan(600);
  });
});

describe('typed (write) questions', () => {
  const count = (isNew: boolean, listening: boolean, writing: boolean) => {
    const rng = seeded(11);
    const n = { sentence: 0, 'en-ko': 0, listen: 0, write: 0 };
    for (let i = 0; i < 2000; i++) n[pickMode(isNew, listening, rng, writing)]++;
    return n;
  };

  it('never asks a new word to be typed, and none when writing is off', () => {
    expect(count(true, true, true).write).toBe(0);
    expect(count(false, true, false).write).toBe(0);
  });

  it('makes about 1 in 5 review questions a typed one, keeping the other kinds', () => {
    const n = count(false, true, true);
    expect(n.write).toBeGreaterThan(330);
    expect(n.write).toBeLessThan(570);
    expect(n.listen).toBeGreaterThan(400);
    expect(n.sentence).toBeGreaterThan(350);
    expect(n['en-ko']).toBeGreaterThan(350);
  });

  const card = (lemma: string) => cards.find((c) => c.entry.lemma === lemma)!;

  it('accepts the dictionary form, ignoring spaces and punctuation', () => {
    expect(checkTyped('가다', card('가다'), cards).verdict).toBe('right');
    expect(checkTyped(' 가 다. ', card('가다'), cards).verdict).toBe('right');
    expect(checkTyped('', card('가다'), cards).verdict).toBe('wrong');
    expect(checkTyped('오다', card('가다'), cards).verdict).toBe('wrong');
  });

  it('counts a word with the same meaning as also right and names it, but not an opposite', () => {
    const no = cards.find((c) => c.entry.lemma === '아니요' && c.sense.gloss.includes('no'))!;
    expect(checkTyped('아니', no, cards)).toEqual({ verdict: 'also', lemma: '아니' });
    // 가다 and 오다 are linked as related words, but 오다 is not an answer for "to go".
    expect(checkTyped('오다', card('가다'), cards).verdict).toBe('wrong');
  });

  it('hints with the first syllable only', () => {
    expect(typedHint('공부하다')).toBe('공○○○');
    expect(typedHint('물')).toBe('물');
  });
});
