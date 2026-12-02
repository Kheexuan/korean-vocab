// Daily goal and streak. A day's count is every answer given that day: quiz answers (new + reviews,
// logged by `review` in srs.ts) plus grammar and listening answers (`other`, logged here).
import { dayKey, type Progress } from './srs';

export const DAILY_GOALS = [10, 20, 30, 50];
export const DEFAULT_GOAL = 20;

export const dailyGoal = (p: Progress): number => p.settings.dailyGoal ?? DEFAULT_GOAL;

/** Answers given on the day of `d`. */
export function dayCount(p: Progress, d: Date): number {
  const s = p.days[dayKey(d)];
  return s ? s.new + s.reviews + (s.other ?? 0) : 0;
}

/** Records `n` grammar or listening answers for today. Returns a new Progress. */
export function logPractice(p: Progress, now: Date, n = 1): Progress {
  const day = dayKey(now);
  const s = p.days[day] ?? { new: 0, reviews: 0 };
  return { ...p, days: { ...p.days, [day]: { ...s, other: (s.other ?? 0) + n } } };
}

export interface WeekDay {
  key: string;
  /** One-letter weekday label (M, T, W …). */
  label: string;
  count: number;
  met: boolean;
  today: boolean;
}

const LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** The last seven days, oldest first, ending today. */
export function lastWeek(p: Progress, now: Date): WeekDay[] {
  const goal = dailyGoal(p);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (6 - i));
    const count = dayCount(p, d);
    return { key: dayKey(d), label: LETTER[d.getDay()], count, met: count >= goal, today: i === 6 };
  });
}
