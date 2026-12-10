import { describe, expect, it } from 'vitest';
import { emptyProgress } from '../../core/srs';
import { appWidePart, importCheck, withAppWide } from './store';

describe('progress per course', () => {
  it('takes the app-wide settings from the Korean record and keeps the rest', () => {
    const ko = { ...emptyProgress(), settings: { quizSize: 20, lang: 'zh' as const, dailyGoal: 30, pinyin: false, voice: 'yuna' } };
    const zh = { ...emptyProgress(), settings: { quizSize: 10, voice: 'tingting', lang: 'en' as const } };
    const merged = withAppWide(zh, ko);
    expect(merged.settings.lang).toBe('zh');
    expect(merged.settings.dailyGoal).toBe(30);
    expect(merged.settings.pinyin).toBe(false);
    expect(merged.settings.voice).toBe('tingting');
    expect(merged.settings.quizSize).toBe(10);
  });
  it('picks out only the app-wide settings', () => {
    expect(appWidePart({ ...emptyProgress(), settings: { quizSize: 5, lang: 'en', voice: 'x' } })).toEqual({ lang: 'en' });
  });
  it('says which course a backup belongs to', () => {
    expect(importCheck({ version: 1, cards: {} }, 'zh')).toBe('ko');
    expect(importCheck({ version: 1, cards: {}, course: 'zh' }, 'zh')).toBe('ok');
    expect(importCheck({ version: 1, cards: {} }, 'ko')).toBe('ok');
  });
});
