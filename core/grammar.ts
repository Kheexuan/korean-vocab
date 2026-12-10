// Grammar points (data/grammar.json): notes, practice questions, and links from the
// word-by-word breakdowns. No DOM code here.

export interface GrammarForm { when: string; add: string; eg: string }
export interface GrammarExample { ko: string; en: string }
/** A breakdown part that belongs to this point: same form, gloss containing `g`, and entry id `id` (if given). */
export interface GrammarTag { f: string; g?: string; id?: string }

/** Understand: pick the right meaning. `answer` indexes `options`. */
export interface UnderstandQ { ko: string; q: string; options: string[]; answer: number; why: string }
/** Make: fill the gap (___) in `ko`. */
export interface ChooseQ { kind: 'choose'; ko: string; en: string; options: string[]; answer: number; why: string }
/** Make: tap tiles in order. `alt` lists other correct orders; `extra` are wrong tiles mixed in. */
export interface BuildQ { kind: 'build'; en: string; answer: string[]; alt?: string[][]; extra: string[]; why: string }
export type MakeQ = ChooseQ | BuildQ;

export interface GrammarPoint {
  id: string;
  title: string;
  pattern: string;
  meaning: string;
  explain: string[];
  forms: GrammarForm[];
  examples: GrammarExample[];
  tags: GrammarTag[];
  /** Skip app sentences containing any of these (e.g. -고 싶다 when showing -고 "and"). */
  avoid?: string[];
  /** Only use app sentences containing one of these (e.g. 거예 for the future -(으)ㄹ 거예요). */
  require?: string[];
  /** Skip example words that also contain these parts (e.g. past -었 when showing the present -어요). */
  exclude?: GrammarTag[];
  understand: UnderstandQ[];
  make: MakeQ[];
}

/** `sets`: how the list is grouped (name, first index, end index); the Korean list uses the sets in main.ts. */
export interface Grammar { version: number; points: GrammarPoint[]; sets?: { name: string; from: number; to: number }[] }

interface Part { f: string; g: string; id?: string }
interface WordParts { w: string; p: Part[] }

export function tagMatches(tag: GrammarTag, part: Part): boolean {
  if (part.f !== tag.f) return false;
  if (tag.id ? part.id !== tag.id : part.id) return false;
  return !tag.g || part.g.includes(tag.g);
}

/** The grammar point a breakdown part belongs to, if any. */
export function pointForPart(part: Part, points: GrammarPoint[]): GrammarPoint | undefined {
  return points.find((p) => p.tags.some((t) => tagMatches(t, part)) && !(p.exclude ?? []).some((t) => tagMatches(t, part)));
}

export interface FoundExample { key: string; ko: string; en: string; word: string }

/**
 * Real app sentences that use the point. `sentences` maps breakdown keys to their text.
 * Higher-ranked keys (e.g. from learned words) come first, then sentences of a comfortable length.
 */
export function findExamples(
  point: GrammarPoint,
  breakdown: Record<string, WordParts[]>,
  sentences: Map<string, { ko: string; en: string }>,
  limit = 4,
  rank: (key: string) => number = () => 0,
): FoundExample[] {
  const seen = new Set<string>();
  const found: (FoundExample & { pref: number })[] = [];
  for (const [key, words] of Object.entries(breakdown)) {
    const s = sentences.get(key);
    // Very short lines are often fragments (콩 싫어해서.); long ones are hard to read.
    if (!s || seen.has(s.ko) || s.ko.length < 10 || s.ko.length > 32) continue;
    if (point.avoid?.some((a) => s.ko.includes(a))) continue;
    if (point.require && !point.require.some((r) => s.ko.includes(r))) continue;
    const hit = (tags: GrammarTag[] | undefined, x: WordParts) => x.p.some((p) => (tags ?? []).some((t) => tagMatches(t, p)));
    const w = words.find((x) => hit(point.tags, x) && !hit(point.exclude, x));
    if (!w) continue;
    seen.add(s.ko);
    found.push({ key, ko: s.ko, en: s.en, word: w.w, pref: rank(key) });
  }
  // Sentences around 16 characters read best: long enough to be whole, short enough to follow.
  const fit = (f: FoundExample) => Math.abs(f.ko.length - 16);
  found.sort((a, b) => b.pref - a.pref || fit(a) - fit(b) || a.ko.localeCompare(b.ko));
  return found.slice(0, limit).map(({ pref: _, ...rest }) => rest);
}

/** True when the tapped tiles are the answer or one of the other accepted orders. */
export function checkOrder(chosen: string[], q: BuildQ): boolean {
  const same = (a: string[]) => a.length === chosen.length && a.every((t, i) => t === chosen[i]);
  return same(q.answer) || (q.alt ?? []).some(same);
}

/** Fisher–Yates shuffle into a new array. */
export function shuffle<T>(items: T[], rand: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Options in a random order, with the new position of the right answer. */
export function shuffledOptions(options: string[], answer: number, rand: () => number = Math.random): { options: string[]; answer: number } {
  const order = shuffle(options.map((_, i) => i), rand);
  return { options: order.map((i) => options[i]), answer: order.indexOf(answer) };
}

// ---------- spaced review ----------

/** Saved per practised point. `due` and `step` are set once a point is on the review schedule. */
export interface GrammarRecord { best: number; last: string; due?: string; step?: number }

/** Days until the next review, by step: a point you keep getting right comes back less and less often. */
export const REVIEW_DAYS = [1, 3, 7, 16, 35, 80, 180];

const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
const clampStep = (n: number) => Math.max(0, Math.min(REVIEW_DAYS.length - 1, n));

/** When the point is due. Points practised before reviews existed count from their last practice. */
export function dueDate(r: GrammarRecord): Date {
  return r.due ? new Date(r.due) : addDays(new Date(r.last), REVIEW_DAYS[r.best >= 8 ? 1 : 0]);
}

/** After a full practice (all 10 questions): 8 or more right moves the point on, fewer starts it again. */
export function afterPractice(prev: GrammarRecord | undefined, correct: number, total: number, now: Date): GrammarRecord {
  const good = correct >= Math.ceil(total * 0.8);
  const step = good ? clampStep((prev?.step ?? 0) + 1) : 0;
  return { best: Math.max(prev?.best ?? 0, correct), last: now.toISOString(), step, due: addDays(now, REVIEW_DAYS[step]).toISOString() };
}

/** After a review (a few questions on the point): all right moves it on, none right starts it again. */
export function afterReview(prev: GrammarRecord, right: number, asked: number, now: Date): GrammarRecord {
  const step = clampStep(right === asked ? (prev.step ?? (prev.best >= 8 ? 1 : 0)) + 1 : right === 0 ? 0 : (prev.step ?? 0));
  return { ...prev, last: now.toISOString(), step, due: addDays(now, REVIEW_DAYS[step]).toISOString() };
}

/** Practised points that are due, most overdue first. `ids` keeps only points that still exist. */
export function duePoints(records: Record<string, GrammarRecord> | undefined, ids: string[], now: Date): string[] {
  return ids
    .filter((id) => records?.[id] && dueDate(records[id]) <= now)
    .sort((a, b) => +dueDate(records![a]) - +dueDate(records![b]));
}

/** "today", "tomorrow", "in 5 days". */
export function dueLabel(r: GrammarRecord, now: Date): string {
  const days = Math.ceil((+dueDate(r) - +now) / 86_400_000);
  return days <= 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;
}
