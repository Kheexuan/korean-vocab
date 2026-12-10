import { describe, expect, it } from 'vitest';
import { splitZh } from './zhsplit';
import { analyseZh, buildIndex } from './reader';
import type { Entry } from './types';

const words = new Set(['我', '喜欢', '喝', '咖啡', '喜']);

describe('splitting Chinese', () => {
  it('takes the longest known word first', () => {
    expect(splitZh('我喜欢喝咖啡。', words)).toEqual(['我', '喜欢', '喝', '咖啡', '。']);
  });
  it('keeps unknown characters alone and other text whole', () => {
    expect(splitZh('猫喝 3 杯', words)).toEqual(['猫', '喝', ' 3 ', '杯']);
  });
});

describe('Chinese reader', () => {
  const entry = (id: string, lemma: string) =>
    ({ id, lemma, order: 1, unit: 1, tier: 'hsk1', pos: 'verb', rom: '', senses: [{ id: 's1', gloss: ['x'], examples: [] }], review: 'draft' }) as Entry;
  const index = buildIndex([entry('z1', '喜欢'), entry('z2', '咖啡')]);
  it('links known words and leaves unknown ones empty', () => {
    const tokens = analyseZh('我喜欢咖啡！', index);
    expect(tokens.map((t) => t.text)).toEqual(['我', '喜欢', '咖啡', '！']);
    expect(tokens[1].ids).toEqual(['z1']);
    expect(tokens[0]).toMatchObject({ kind: 'word', ids: [] });
    expect(tokens[3].kind).toBe('other');
  });
});
