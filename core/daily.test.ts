import { describe, expect, it } from 'vitest';
import { dailyGoal, dayCount, lastWeek, logPractice } from './daily';
import { emptyProgress, streak } from './srs';

describe('daily goal', () => {
  const now = new Date(2026, 11, 2, 10);

  it('counts quiz answers and other practice together', () => {
    let p = emptyProgress();
    p.days['2026-12-02'] = { new: 3, reviews: 4 };
    p = logPractice(p, now, 5);
    expect(dayCount(p, now)).toBe(12);
    expect(p.days['2026-12-02']).toEqual({ new: 3, reviews: 4, other: 5 });
  });

  it('uses 20 unless set', () => {
    const p = emptyProgress();
    expect(dailyGoal(p)).toBe(20);
    expect(dailyGoal({ ...p, settings: { ...p.settings, dailyGoal: 50 } })).toBe(50);
  });

  it('builds the last seven days ending today', () => {
    let p = emptyProgress();
    p = { ...p, settings: { ...p.settings, dailyGoal: 10 } };
    p.days['2026-11-30'] = { new: 10, reviews: 0 };
    p.days['2026-12-01'] = { new: 2, reviews: 0 };
    const week = lastWeek(p, now);
    expect(week).toHaveLength(7);
    expect(week[6]).toMatchObject({ key: '2026-12-02', today: true, label: 'W', count: 0 });
    expect(week[4]).toMatchObject({ key: '2026-11-30', met: true });
    expect(week[5]).toMatchObject({ key: '2026-12-01', met: false, count: 2 });
  });

  it('grammar or listening practice alone keeps the streak', () => {
    const p = logPractice(emptyProgress(), now, 1);
    expect(streak(p, now)).toBe(1);
  });
});
