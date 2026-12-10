import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyGrammarOverlay, applyLevelsOverlay, applyVocabOverlay, vocabCoverage, type VocabZh } from './lang';
import { buildListenTest, TEST_PLAN } from './listentest';
import { buildQuestion, checkTyped } from './quiz';
import { allCards, type Entry, type Levels, type Vocab } from './types';
import type { Grammar } from './grammar';

const load = <T>(p: string): T => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const fresh = () => load<Vocab>('../data/vocab.json').entries;
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function mini(): Entry[] {
  return [
    { id: 'w1', order: 1, unit: 1, tier: 'beginner', lemma: '가다', pos: 'verb', rom: 'gada', review: 'draft', note: 'Basic.',
      senses: [{ id: 's1', gloss: ['to go'], note: 'Movement.', examples: [{ ko: '가요.', en: 'I go.', form: '가요', level: 'haeyo' }, { ko: '갔어요.', en: 'I went.', form: '갔어요', level: 'haeyo' }],
        dialogues: [{ form: '가요', level: 'haeyo', lines: [{ s: 'A', ko: '가요?', en: 'Going?' }, { s: 'B', ko: '네, 가요.', en: 'Yes.' }] }] }] },
  ];
}

describe('vocab overlay', () => {
  it('swaps in the Chinese and keeps the English for checks', () => {
    const es = mini();
    applyVocabOverlay(es, { w1: { n: '基本。' }, 'w1:s1': { g: ['去'], n: '移动。', x: ['我去。'] } });
    const s = es[0].senses[0];
    expect(es[0].note).toBe('基本。');
    expect(s.gloss).toEqual(['去']);
    expect(s.glossEn).toEqual(['to go']);
    expect(s.note).toBe('移动。');
    expect(s.noteEn).toBe('Movement.');
    expect(s.examples.map((x) => x.en)).toEqual(['我去。', '']);
    expect(s.dialogues![0].lines.map((l) => l.en)).toEqual(['', '']);
  });

  it('lists what is still missing', () => {
    const es = mini();
    expect(vocabCoverage(es, {}).missing).toEqual(['w1', 'w1:s1']);
    expect(vocabCoverage(es, { w1: { n: '基本。' }, 'w1:s1': { g: ['去'] } }).missing).toEqual(['w1:s1']);
    expect(vocabCoverage(es, { w1: { n: '基本。' }, 'w1:s1': { g: ['去'], n: '移动。' } }).missing).toEqual([]);
  });

  it('never offers a word with the same Chinese meaning as a wrong option', () => {
    const es = fresh();
    const zh: VocabZh = {};
    // Every word gets one of a few meanings, so many words share a meaning.
    for (const e of es) for (const s of e.senses) zh[`${e.id}:${s.id}`] = { g: [['甲', '乙', '丙', '丁', '戊'][e.order % 5]] };
    applyVocabOverlay(es, zh);
    const cards = allCards(es).slice(0, 400);
    const rng = seeded(3);
    for (const c of cards.slice(0, 50)) {
      const q = buildQuestion(c, cards, 'ko-en', rng);
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.options.filter((o) => o === q.options[q.answerIndex])).toHaveLength(1);
    }
  });

  it('still accepts a typed English synonym after the overlay', () => {
    const es = fresh();
    applyVocabOverlay(es, {});
    const cards = allCards(es);
    const card = cards.find((c) => c.entry.lemma === '가다')!;
    expect(checkTyped('가다', card, cards).verdict).toBe('right');
  });

  it('asks word questions when no sentence has a translation', () => {
    const es = fresh();
    applyVocabOverlay(es, {});
    const cards = allCards(es);
    const items = buildListenTest(cards.slice(0, 200), cards, seeded(5), undefined, TEST_PLAN);
    expect(items).toHaveLength(10);
    expect(items.every((i) => i.kind === 'word')).toBe(true);
  }, 30_000);
});

describe('levels and grammar overlays', () => {
  it('replaces unit titles and tier names', () => {
    const lv = load<Levels>('../data/levels.json');
    applyLevelsOverlay(lv, { tiers: { beginner: { name: '初级', milestones: ['问候'] } }, units: { '1': { title: '问候与礼貌用语' } } });
    expect(lv.tiers[0].name).toBe('初级');
    expect(lv.tiers[0].milestones[0].goal).toBe('问候');
    expect(lv.units[0].title).toBe('问候与礼貌用语');
    expect(lv.units[1].title).not.toBe('问候与礼貌用语');
  });

  it('merges grammar text by index and leaves the rest', () => {
    const g = load<Grammar>('../data/grammar.json');
    const p = g.points[0];
    const ko = p.examples[0].ko;
    applyGrammarOverlay(g, { [p.id]: { title: '은/는 与 이/가', explain: ['话题。'], examples: [{ en: '我是学生。' }] } });
    expect(p.title).toBe('은/는 与 이/가');
    expect(p.explain[0]).toBe('话题。');
    expect(p.examples[0].en).toBe('我是学生。');
    expect(p.examples[0].ko).toBe(ko);
  });
});

describe('Chinese data (stage 1: offered to learners, so it must be complete)', () => {
  it('has every meaning and note, every unit title and every grammar point', () => {
    const zhVocab = load<VocabZh>('../data/zh/vocab.json');
    expect(vocabCoverage(fresh(), zhVocab).missing).toEqual([]);
    const lv = load<Levels>('../data/levels.json');
    const zhLevels = load<{ tiers: Record<string, unknown>; units: Record<string, { title: string; goal: string }> }>('../data/zh/levels.json');
    expect(lv.units.filter((u) => !zhLevels.units[u.id]?.title || !zhLevels.units[u.id]?.goal).map((u) => u.id)).toEqual([]);
    expect(lv.tiers.filter((t) => !zhLevels.tiers[t.id]).map((t) => t.id)).toEqual([]);
    const g = load<Grammar>('../data/grammar.json');
    const zhGrammar = load<Record<string, unknown>>('../data/zh/grammar.json');
    expect(g.points.filter((p) => !zhGrammar[p.id]).map((p) => p.id)).toEqual([]);
  });

  it('has a translation for every example and conversation line (stage 2)', () => {
    const es = fresh();
    applyVocabOverlay(es, load<VocabZh>('../data/zh/vocab.json'));
    const missing: string[] = [];
    for (const e of es)
      for (const s of e.senses) {
        s.examples.forEach((x, i) => !x.en && missing.push(`${e.id}:${s.id}:x${i}`));
        (s.dialogues ?? []).forEach((d, di) => d.lines.forEach((l, li) => !l.en && missing.push(`${e.id}:${s.id}:d${di}:${li}`)));
      }
    expect(missing.slice(0, 5)).toEqual([]);
  });

  it('has Chinese for every word-by-word gloss', () => {
    const b = load<Record<string, { p: { g: string }[] }[]>>('../data/breakdown.json');
    const zhGloss = load<Record<string, string>>('../data/zh/glosses.json');
    const missing = new Set<string>();
    for (const words of Object.values(b)) for (const w of words) for (const p of w.p) if (p.g && !zhGloss[p.g]) missing.add(p.g);
    expect([...missing].slice(0, 5)).toEqual([]);
  });
});
