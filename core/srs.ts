// Spaced repetition with FSRS (ts-fsrs, MIT). The classic FSRS class in ts-fsrs 6
// uses the FSRS-6 model. Desired retention 0.90.
import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card, type Grade } from "ts-fsrs";
import type { CardRef, Entry } from './types';
import type { Lang } from './lang';
import { cardKey } from './types';

export { Rating, State };
export type { Card };

const scheduler = fsrs(generatorParameters({ request_retention: 0.9, enable_fuzz: true, enable_short_term: true }));

/** Stored form of a card (dates as ISO strings so it can go into JSON / IndexedDB). */
export interface StoredCard {
  due: string;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: State;
  last_review?: string;
}

export interface Progress {
  version: 1;
  cards: Record<string, StoredCard>;
  /** Per local date (YYYY-MM-DD): new cards introduced, reviews done, and other answers (grammar, listening). */
  days: Record<string, { new: number; reviews: number; other?: number }>;
  /** Words the learner has checked off as learned: entry id → date checked (ISO). The quiz only uses these. */
  learned: Record<string, string>;
  /** `listening` and `writing` (typed answers) are on unless set to false. */
  settings: { quizSize: number; lang?: Lang; voice?: string; rate?: number; listening?: boolean; writing?: boolean; dailyGoal?: number; pinyin?: boolean; listenScope?: string; writeScope?: string };
  /** Grammar practice: point id → best score (out of 10) and when it was last practised (ISO). */
  grammar?: Record<string, { best: number; last: string; due?: string; step?: number }>;
  /** Listening test: best and last score (out of the number of questions), tests taken, last taken (ISO). */
  listenTest?: { best: number; last: number; of: number; taken: number; at: string };
  /** Writing practice scores, kept like listenTest. */
  writeTest?: { best: number; last: number; of: number; taken: number; at: string };
  /** Native-speaker review done on this phone: entry id → verdict (see core/review.ts). */
  reviews?: Record<string, { ok: boolean; flagged: string[]; note?: string; at: string }>;
  /** Reader texts saved to come back to (see core/texts.ts). */
  texts?: { id: string; title: string; text: string; at: string; knewAtSave: number }[];
}

export const emptyProgress = (): Progress => ({ version: 1, cards: {}, days: {}, learned: {}, settings: { quizSize: 20 } });

/** Checks a word off as learned, or un-checks it. Its review history is kept either way. */
export function setLearned(progress: Progress, entryId: string, learned: boolean, now: Date): Progress {
  const next = { ...progress.learned };
  if (learned) next[entryId] = next[entryId] ?? now.toISOString();
  else delete next[entryId];
  return { ...progress, learned: next };
}

export function isChecked(entry: Entry, progress: Progress): boolean {
  return Boolean(progress.learned[entry.id]);
}

export function toStored(c: Card): StoredCard {
  return {
    due: new Date(c.due).toISOString(),
    stability: c.stability,
    difficulty: c.difficulty,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    last_review: c.last_review ? new Date(c.last_review).toISOString() : undefined,
  };
}

export function fromStored(s: StoredCard): Card {
  return {
    ...s,
    due: new Date(s.due),
    last_review: s.last_review ? new Date(s.last_review) : undefined,
  } as Card;
}

export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Applies one answer. Returns a new Progress (does not mutate the input). */
export function review(progress: Progress, key: string, grade: Grade, now: Date): Progress {
  const existing = progress.cards[key];
  const card = existing ? fromStored(existing) : createEmptyCard(now);
  const next = scheduler.next(card, now, grade).card;
  const day = dayKey(now);
  const stats = progress.days[day] ?? { new: 0, reviews: 0 };
  return {
    ...progress,
    cards: { ...progress.cards, [key]: toStored(next) },
    days: { ...progress.days, [day]: existing ? { ...stats, reviews: stats.reviews + 1 } : { ...stats, new: stats.new + 1 } },
  };
}

export interface Session {
  due: CardRef[];
  fresh: CardRef[];
}

/**
 * The quiz only uses words the learner checked off. Each meaning of a checked word is a card:
 * cards due for review (most overdue first), then checked cards never quizzed yet (oldest check first),
 * up to the quiz size.
 */
export function planSession(cards: CardRef[], progress: Progress, now: Date): Session {
  const mine = cards.filter((c) => progress.learned[c.entry.id]);
  const due = mine
    .filter((c) => progress.cards[c.key] && new Date(progress.cards[c.key].due) <= now)
    .sort((a, b) => +new Date(progress.cards[a.key].due) - +new Date(progress.cards[b.key].due));
  const fresh = mine
    .filter((c) => !progress.cards[c.key])
    .sort((a, b) => progress.learned[a.entry.id].localeCompare(progress.learned[b.entry.id]) || a.entry.order - b.entry.order);
  const size = progress.settings.quizSize;
  return { due: due.slice(0, size), fresh: fresh.slice(0, Math.max(0, size - due.length)) };
}

/** Cards that are well known: answered right repeatedly. The quiz then uses the harder conversation examples. */
export function isMature(key: string, progress: Progress): boolean {
  const c = progress.cards[key];
  return Boolean(c && c.state === State.Review && c.reps - c.lapses >= 2);
}

/** A word counts as mastered once every one of its meanings has graduated to the Review state. */
export function isMastered(entry: Entry, progress: Progress): boolean {
  return entry.senses.every((s) => progress.cards[cardKey(entry.id, s.id)]?.state === State.Review);
}

export function isStarted(entry: Entry, progress: Progress): boolean {
  return entry.senses.some((s) => progress.cards[cardKey(entry.id, s.id)]);
}

/** Ids of words the learner knows — the "known" set a future reader will use for highlighting. */
export function knownWordIds(entries: Entry[], progress: Progress): string[] {
  return entries.filter((e) => isChecked(e, progress)).map((e) => e.id);
}

/** Days in a row with at least one answer, counting back from today (or yesterday, if nothing yet today). */
export function streak(progress: Progress, now: Date): number {
  const active = (d: Date) => {
    const s = progress.days[dayKey(d)];
    return Boolean(s && s.new + s.reviews + (s.other ?? 0) > 0);
  };
  const d = new Date(now);
  if (!active(d)) d.setDate(d.getDate() - 1);
  let n = 0;
  while (active(d)) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
