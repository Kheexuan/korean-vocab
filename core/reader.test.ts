import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { analyse, buildIndex, stemCandidates, type Breakdown } from './reader';
import type { Vocab } from './types';

const vocab: Vocab = JSON.parse(readFileSync(new URL('../data/vocab.json', import.meta.url), 'utf8'));
const breakdown: Breakdown = JSON.parse(readFileSync(new URL('../data/breakdown.json', import.meta.url), 'utf8'));
const index = buildIndex(vocab.entries, breakdown);
// Dictionary forms only (no example shapes, no breakdown): forces the guessing rules.
const bare = buildIndex(vocab.entries.map((e) => ({ ...e, forms: undefined, senses: [] })));
const lemmaOf = (id: string) => vocab.entries.find((e) => e.id === id)!.lemma;
const words = (text: string, idx = index) =>
  analyse(text, idx)
    .filter((t) => t.kind === 'word')
    .map((t) => [t.text, t.ids[0] ? lemmaOf(t.ids[0]) : null, t.sure] as const);

describe('reader', () => {
  it('keeps every character of the text, in order', () => {
    const text = '오늘 날씨가 정말 좋아서, 친구랑 공원에 갔어요! (2026) OK?';
    expect(analyse(text, index).map((t) => t.text).join('')).toBe(text);
  });

  it('matches a normal sentence to dictionary forms', () => {
    const got = new Map(words('오늘 날씨가 정말 좋아서 친구랑 공원에 갔어요.').map(([w, l]) => [w, l]));
    expect(got.get('오늘')).toBe('오늘');
    expect(got.get('날씨가')).toBe('날씨');
    expect(got.get('정말')).toBe('정말');
    expect(got.get('좋아서')).toBe('좋다');
    expect(got.get('친구랑')).toBe('친구');
    expect(got.get('공원에')).toBe('공원');
    expect(got.get('갔어요')).toBe('가다');
  });

  it('strips particle chains from known words (학교에서는)', () => {
    const [[, lemma, sure]] = words('학교에서는');
    expect(lemma).toBe('학교');
    expect(sure).toBe(true);
  });

  it('guesses irregular verbs and adjectives without the example data', () => {
    const cases: [string, string][] = [
      ['갔어요', '가다'],
      ['공부했어요', '공부하다'],
      ['기다렸어요', '기다리다'],
      ['배웠습니다', '배우다'],
      ['고마웠어요', '고맙다'],
      ['바빴어요', '바쁘다'],
      ['몰랐어요', '모르다'],
      ['마셨어요', '마시다'],
      ['갑니다', '가다'],
    ];
    for (const [w, lemma] of cases) {
      expect(vocab.entries.some((e) => e.lemma === lemma), `${lemma} is in the app`).toBe(true);
      const [[, got, sure]] = words(w, bare);
      expect(got, w).toBe(lemma);
      expect(sure).toBe(false);
    }
  });

  it('builds dictionary-form candidates from stems', () => {
    expect(stemCandidates('갔')).toContain('가다');
    expect(stemCandidates('고마워')).toContain('고맙다');
    expect(stemCandidates('몰라')).toContain('모르다');
    expect(stemCandidates('사')).toContain('살다');
  });

  it("leaves words the app doesn't have unmatched", () => {
    const [[, lemma]] = words('퀀텀');
    expect(lemma).toBeNull();
  });

  it('picks the meaning of a word spelled the same from the words around it', () => {
    const gloss = (text: string, word: string) => {
      const t = analyse(text, index).find((x) => x.text === word)!;
      return [vocab.entries.find((e) => e.id === t.ids[0])!.senses[0].gloss[0], t.byContext];
    };
    expect(gloss('겨울이라 눈이 많이 와서 길이 미끄러워요.', '눈이')).toEqual(['snow', true]);
    expect(gloss('눈이 아파서 안과에 갔어요.', '눈이')).toEqual(['eye', true]);
    expect(gloss('배가 고파서 밥을 먹었어요.', '배가')).toEqual(['stomach', true]);
    expect(gloss('배를 타고 섬에 갔어요.', '배를')).toEqual(['boat', true]);
    expect(gloss('차를 운전해서 회사에 가요.', '차를')).toEqual(['car', true]);
    expect(gloss('한강 다리를 건너서 집에 가요.', '다리를')).toEqual(['bridge', true]);
    expect(gloss('다리가 아파서 못 걸어요.', '다리가')).toEqual(['leg', true]);
  });

  it('always offers every meaning of a shared spelling, once each', () => {
    const t = analyse('과일 가게에서 배를 샀어요.', index).find((x) => x.text === '배를')!;
    const lemmas = t.ids.map(lemmaOf);
    expect(lemmas.filter((l) => l === '배')).toHaveLength(3);
    expect(new Set(t.ids).size).toBe(t.ids.length);
  });

  it('matches phrases with a space as one word', () => {
    const phrase = vocab.entries.find((e) => e.lemma.includes(' '))!;
    const toks = analyse(`네, ${phrase.lemma}.`, index).filter((t) => t.kind === 'word');
    expect(toks.some((t) => t.text === phrase.lemma && t.ids.includes(phrase.id))).toBe(true);
  });

  it('finds the headword in most example sentences', () => {
    let hit = 0;
    let total = 0;
    for (const e of vocab.entries)
      for (const s of e.senses)
        for (const ex of s.examples) {
          total++;
          if (analyse(ex.ko, index).some((t) => t.ids.includes(e.id))) hit++;
        }
    expect(hit / total).toBeGreaterThan(0.95);
  }, 60_000);
});
