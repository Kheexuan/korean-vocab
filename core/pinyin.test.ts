import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkTypedZh, normaliseHan, pinyinKey } from './pinyin';
import { checkPhrase, checkDictation, typeable } from './listentest';
import { checkTyped, setCourseScript } from './quiz';
import type { CardRef, Entry } from './types';

const nihao = { lemma: '你好', rom: 'nǐ hǎo' };

describe('pinyin answers', () => {
  it('accepts characters, toned and numbered pinyin, and pinyin without tones', () => {
    expect(checkTypedZh('你好', nihao)).toBe('right');
    expect(checkTypedZh('nǐ hǎo', nihao)).toBe('right');
    expect(checkTypedZh('ni3hao3', nihao)).toBe('right');
    expect(checkTypedZh('Ni3 Hao3', nihao)).toBe('right');
    expect(checkTypedZh('nihao', nihao)).toBe('toneless');
  });
  it('rejects wrong tones and wrong characters', () => {
    expect(checkTypedZh('ni2hao3', nihao)).toBe('wrong');
    expect(checkTypedZh('你们', nihao)).toBe('wrong');
    expect(checkTypedZh('', nihao)).toBe('wrong');
  });
  it('handles the neutral tone and ü', () => {
    expect(checkTypedZh('peng2you', { lemma: '朋友', rom: 'péngyou' })).toBe('right');
    expect(checkTypedZh('lv4se4', { lemma: '绿色', rom: 'lǜsè' })).toBe('right');
    expect(pinyinKey('nǚ').letters).toBe('nu');
  });
  it('keeps only characters', () => {
    expect(normaliseHan('你好！ a1')).toBe('你好');
  });
});

describe('Chinese course checks', () => {
  beforeAll(() => setCourseScript('zh'));
  afterAll(() => setCourseScript('ko'));
  const entry = { id: 'z1', lemma: '你好', rom: 'nǐ hǎo', senses: [{ id: 's1', gloss: ['hello'], examples: [] }] } as unknown as Entry;
  const card: CardRef = { key: 'z1:s1', entry, sense: entry.senses[0] };
  it('marks typed words with pinyin', () => {
    expect(checkTyped('nihao', card, [card]).verdict).toBe('right');
    expect(checkTyped('ni2hao3', card, [card]).verdict).toBe('wrong');
  });
  it('marks dictation and sentences by characters', () => {
    expect(checkDictation('你好', '你好', 'nǐ hǎo')).toBe('right');
    expect(checkDictation('ni3hao3', '你好', 'nǐ hǎo')).toBe('right');
    expect(checkDictation('你们', '你好', 'nǐ hǎo')).toBe('wrong');
    expect(checkPhrase('我很好', '我很好。').verdict).toBe('right');
    expect(checkPhrase('我很好吗', '我很好。').verdict).not.toBe('right');
  });
  it('lets short Chinese sentences be typed', () => {
    expect(typeable('我很好。')).toBe(true);
    expect(typeable('好。')).toBe(false);
    expect(typeable('我有3本书。')).toBe(false);
  });
});

describe('Chinese sentences typed in pinyin', () => {
  beforeAll(() => setCourseScript('zh'));
  afterAll(() => setCourseScript('ko'));
  it('accepts the sentence pinyin, with or without tones', () => {
    expect(checkPhrase('wo3 hen3 hao3', '我很好。', 'Wǒ hěn hǎo.').verdict).toBe('right');
    expect(checkPhrase('wo hen hao', '我很好。', 'Wǒ hěn hǎo.').verdict).toBe('right');
    expect(checkPhrase('wo hen lei', '我很好。', 'Wǒ hěn hǎo.').verdict).not.toBe('right');
  });
});
