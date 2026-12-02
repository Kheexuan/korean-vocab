import { describe, expect, it } from 'vitest';
import { isSaved, MAX_TEXTS, removeText, saveText, textTitle } from './texts';

const day = (d: number) => new Date(2026, 11, d, 12);

describe('saved reader texts', () => {
  it('titles a text from its first line, cut at a word', () => {
    expect(textTitle('안녕하세요!\n두 번째 줄')).toBe('안녕하세요!');
    expect(textTitle('저는 요즘 한국어를 공부하고 있어요. 어제는 친구랑 같이 시장에 갔어요.')).toBe('저는 요즘 한국어를 공부하고 있어요. 어제는…');
  });

  it('saves new texts at the top and keeps the first score when saved again', () => {
    let list = saveText([], ' 첫 번째 글 ', 40, day(1));
    list = saveText(list, '두 번째 글', 70, day(2));
    expect(list.map((t) => t.text)).toEqual(['두 번째 글', '첫 번째 글']);
    list = saveText(list, '첫 번째 글', 90, day(3));
    expect(list.map((t) => t.text)).toEqual(['첫 번째 글', '두 번째 글']);
    expect(list[0].knewAtSave).toBe(40);
    expect(list[0].at).toBe(day(3).toISOString());
    expect(isSaved(list, '두 번째 글 ')).toBe(true);
    expect(isSaved(list, '')).toBe(false);
  });

  it('ignores empty text, keeps the newest texts only, and removes by id', () => {
    expect(saveText([], '   ', 0, day(1))).toEqual([]);
    let list: ReturnType<typeof saveText> = [];
    for (let i = 0; i < MAX_TEXTS + 5; i++) list = saveText(list, `글 ${i}`, 0, new Date(2026, 11, 1, 0, i));
    expect(list).toHaveLength(MAX_TEXTS);
    expect(list[0].text).toBe(`글 ${MAX_TEXTS + 4}`);
    expect(removeText(list, list[0].id)).toHaveLength(MAX_TEXTS - 1);
  });
});
