// Spaced repetition with FSRS (ts-fsrs, MIT). The classic FSRS class in ts-fsrs 6
// uses the FSRS-6 model. Desired retention 0.90.
import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card, type Grade } from "ts-fsrs";
import type { CardRef, Entry } from './types';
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
  /** Per local date (YYYY-MM-DD): how many new cards were introduced and reviews done. */
  days: Record<string, { new: number; reviews: number }>;
  settings: { newPerDay: number };
}

export const emptyProgress = (): Progress => ({ version: 1, cards: {}, days: {}, settings: { newPerDay: 10 } });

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

/** Cards due now (most overdue first) plus today's remaining allowance of new cards, in course order. */
export function planSession(cards: CardRef[], progress: Progress, now: Date): Session {
  const due = cards
    .filter((c) => progress.cards[c.key] && new Date(progress.cards[c.key].due) <= now)
    .sort((a, b) => +new Date(progress.cards[a.key].due) - +new Date(progress.cards[b.key].due));
  const introducedToday = progress.days[dayKey(now)]?.new ?? 0;
  const allowance = Math.max(0, progress.settings.newPerDay - introducedToday);
  const fresh = cards.filter((c) => !progress.cards[c.key]).slice(0, allowance);
  return { due, fresh };
}

/** A word counts as learned once every one of its meanings has graduated to the Review state. */
export function isLearned(entry: Entry, progress: Progress): boolean {
  return entry.senses.every((s) => progress.cards[cardKey(entry.id, s.id)]?.state === State.Review);
}

export function isStarted(entry: Entry, progress: Progress): boolean {
  return entry.senses.some((s) => progress.cards[cardKey(entry.id, s.id)]);
}

/** Ids of words the learner knows — the "known" set a future reader will use for highlighting. */
export function knownWordIds(entries: Entry[], progress: Progress): string[] {
  return entries.filter((e) => isLearned(e, progress)).map((e) => e.id);
}
