import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildDialogueItem, buildListenTest, buildWordItem, jamoDistance, soundKey, TEST_PLAN, wordBank } from './listentest';
import { unitTopics } from './quiz';
import { allCards, type Levels, type Vocab } from './types';

const vocab: Vocab = JSON.parse(readFileSync(new URL('../data/vocab.json', import.meta.url), 'utf8'));
const levels: Levels = JSON.parse(readFileSync(new URL('../data/levels.json', import.meta.url), 'utf8'));
const cards = allCards(vocab.entries);
const topics = unitTopics(levels.units);
const bank = wordBank(cards.map((c) => c.entry.lemma));

function seeded(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

describe('listening test', () => {
  it('treats words that end in the same sound as sounding alike', () => {
    expect(soundKey('낫다')).toBe(soundKey('낮다'));
    expect(soundKey('닭')).toBe(soundKey('닥'));
    expect(soundKey('가다')).not.toBe(soundKey('카다'));
  });

  it('measures how close two words look', () => {
    expect(jamoDistance('사과', '사과')).toBe(0);
    expect(jamoDistance('사과', '사고')).toBeLessThan(jamoDistance('사과', '포도'));
  });

  it('never offers a word that could sound the same as the answer', () => {
    const rng = seeded(3);
    for (const card of cards.filter((c) => !c.entry.lemma.includes(' ')).slice(0, 300)) {
      const item = buildWordItem(card, bank, rng);
      expect(item.options).toHaveLength(4);
      expect(item.options[item.answerIndex]).toBe(card.entry.lemma);
      const key = soundKey(card.entry.lemma);
      for (const [i, o] of item.options.entries()) if (i !== item.answerIndex) expect(soundKey(o), `${card.entry.lemma} vs ${o}`).not.toBe(key);
    }
  }, 30_000);

  it('plays two conversation lines and asks for the reply', () => {
    const card = cards.find((c) => c.sense.dialogues?.length)!;
    const item = buildDialogueItem(card, cards, seeded(5), topics)!;
    expect(item.audio).toHaveLength(2);
    expect(item.options[item.answerIndex]).toBe(item.reveal[1].en);
  });

  it('builds a 10-question test, each word asked once, from the given words only', () => {
    const source = cards.filter((c) => c.entry.unit <= 5);
    const test = buildListenTest(source, cards, seeded(9), topics);
    expect(test.map((t) => t.kind)).toEqual(TEST_PLAN);
    expect(new Set(test.map((t) => t.card.entry.id)).size).toBe(test.length);
    for (const t of test) {
      expect(source).toContain(t.card);
      expect(new Set(t.options).size).toBe(4);
      expect(t.answerIndex).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('dictation', () => {
  it('accepts the exact word, ignoring spaces and punctuation', async () => {
    const { checkDictation } = await import('./listentest');
    expect(checkDictation(' 사과. ', '사과')).toBe('right');
    expect(checkDictation('사고', '사과')).toBe('wrong');
    expect(checkDictation('', '사과')).toBe('wrong');
  });

  it('tells the learner when a different spelling sounds the same', async () => {
    const { checkDictation } = await import('./listentest');
    expect(checkDictation('낫다', '낮다')).toBe('sound');
    expect(checkDictation('가치', '같이', '가치')).toBe('sound');
  });

  it('keeps typing out of the listening test', () => {
    expect(TEST_PLAN.every((k) => k === 'word' || k === 'sentence' || k === 'dialogue')).toBe(true);
  });

  it('builds writing practice: words from their meaning, then heard words and sentences', async () => {
    const { WRITE_PLAN } = await import('./listentest');
    const learned = cards.filter((c) => c.entry.unit <= 10);
    const items = buildListenTest(learned, cards, seeded(5), topics, WRITE_PLAN);
    expect(items.map((i) => i.kind)).toEqual(WRITE_PLAN);
    for (const i of items) {
      expect(i.options).toEqual([]);
      expect(i.target).toBeTruthy();
    }
    for (const i of items.filter((x) => x.kind === 'spell')) {
      expect(i.audio).toEqual([]);
      expect(i.target).toBe(i.card.entry.lemma);
      expect(i.clue?.gloss).toBeTruthy();
    }
    for (const i of items.filter((x) => x.kind === 'dictation')) {
      expect(i.options).toEqual([]);
      expect(i.audio).toEqual([i.card.entry.lemma]);
      expect(i.card.entry.lemma).not.toContain(' ');
    }
  });
});

describe('sentence dictation', () => {
  it('accepts the sentence with any spacing or punctuation', async () => {
    const { checkPhrase } = await import('./listentest');
    const r = checkPhrase('저는학생이에요', '저는 학생이에요.');
    expect(r.verdict).toBe('right');
    expect(r.right).toBe(7);
    expect(r.of).toBe(7);
    expect(r.marks.every((m) => m.ok)).toBe(true);
  });

  it('marks the syllables that were missed and keeps spaces and punctuation', async () => {
    const { checkPhrase } = await import('./listentest');
    const r = checkPhrase('저는 학생이예요', '저는 학생이에요.');
    expect(r.marks.map((m) => m.ch).join('')).toBe('저는 학생이에요.');
    expect(r.marks.filter((m) => !m.ok).map((m) => m.ch)).toEqual(['에']);
    expect(r.right).toBe(6);
    // One syllable off in seven: nearly, but not counted as right.
    expect(r.verdict).toBe('close');
    expect(checkPhrase('저는 학생', '저는 학생이에요.').verdict).toBe('wrong');
    expect(checkPhrase('', '저는 학생이에요.').verdict).toBe('wrong');
  });

  it('says when a sentence sounds right but is spelled differently', async () => {
    const { checkPhrase } = await import('./listentest');
    expect(checkPhrase('낫이 길어요', '낮이 길어요').verdict).not.toBe('right');
    expect(checkPhrase('낟 길어요', '낮 길어요').verdict).toBe('sound');
  });

  it('only asks for short Hangul sentences', async () => {
    const { buildPhraseItem, typeable, PHRASE_MAX, PHRASE_MIN, syllables } = await import('./listentest');
    expect(typeable('1년 됐어요')).toBe(false);
    expect(typeable('네.')).toBe(false);
    let built = 0;
    for (const card of cards.slice(0, 400)) {
      const item = buildPhraseItem(card, seeded(2));
      if (!item) continue;
      built++;
      const n = syllables(item.target!).length;
      expect(n).toBeGreaterThanOrEqual(PHRASE_MIN);
      expect(n).toBeLessThanOrEqual(PHRASE_MAX);
      expect(item.audio).toEqual([item.target]);
      expect(item.reveal[0].ko).toBe(item.target);
    }
    expect(built).toBeGreaterThan(300);
  });

  it('fills writing practice at every level, with three typed sentences', async () => {
    const { SPELL_PLAN, WRITE_PLAN } = await import('./listentest');
    for (const unit of [3, 120, 400]) {
      const source = cards.filter((c) => c.entry.unit >= unit && c.entry.unit <= unit + 2);
      const items = buildListenTest(source, cards, seeded(unit), topics, WRITE_PLAN);
      expect(items.map((i) => i.kind), `unit ${unit}`).toEqual(WRITE_PLAN);
      expect(items.filter((i) => i.kind === 'phrase')).toHaveLength(3);
      expect(buildListenTest(source, cards, seeded(unit), topics, SPELL_PLAN).map((i) => i.kind), `unit ${unit}`).toEqual(SPELL_PLAN);
    }
  });
});
