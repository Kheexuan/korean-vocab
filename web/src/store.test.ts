import { describe, expect, it } from 'vitest';
import { emptyProgress } from '../../core/srs';
import { appWidePart, importCheck, koreanWithAppWide, withAppWide } from './store';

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

describe('writing shared settings into the Korean record', () => {
  it('never writes when the Korean record could not be read', () => {
    expect(koreanWithAppWide(undefined, { ...emptyProgress(), settings: { quizSize: 5, dailyGoal: 50 } })).toBeUndefined();
  });
  it('keeps the Korean words and takes the shared settings', () => {
    const ko = { ...emptyProgress(), learned: { w001: 'x' }, settings: { quizSize: 20, voice: 'yuna' } };
    const next = koreanWithAppWide(ko, { ...emptyProgress(), settings: { quizSize: 5, dailyGoal: 50, voice: 'tingting' } })!;
    expect(next.learned).toEqual({ w001: 'x' });
    expect(next.settings).toEqual({ quizSize: 20, voice: 'yuna', dailyGoal: 50 });
  });
});
