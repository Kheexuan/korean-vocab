// Builds multiple-choice questions. Wrong options are chosen so they can never also be
// a correct answer: other meanings of the same spelling, linked words and synonyms are excluded.
import { dialogueExample, type CardRef, type Example } from './types';
import type { CourseId } from './course';
import { checkTypedZh, normaliseHan } from './pinyin';

/** ko-en: pick the word's meaning; en-ko: pick the Korean word; sentence: pick the sentence's translation. */
export type Direction = 'ko-en' | 'en-ko' | 'sentence';

export interface Question {
  card: CardRef;
  direction: Direction;
  /** Main prompt: the Korean word (ko-en), the English meaning (en-ko) or the Korean sentence (sentence). */
  prompt: string;
  /** Example that shows which meaning is being asked. */
  context: Example;
  options: string[];
  answerIndex: number;
}

export type Rng = () => number;

const STOP = new Set(['to', 'be', 'a', 'an', 'the', 'of', 'is', 'it', 'it\'s', 'i', 'you', 'someone', 'something', 'thing', 'person', 'do', 'have', 'for', 'with', 'and', 'or', 'in', 'on', 'at']);

/** Content words of a gloss, with crude stemming so "thanks"/"thank" and "sorry"/"sorry" collide. */
export function glossWords(glosses: string[]): Set<string> {
  const out = new Set<string>();
  for (const g of glosses) {
    const clean = g.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z' ]/g, ' ');
    for (const w of clean.split(/\s+/)) {
      if (w.length < 2 || STOP.has(w)) continue;
      out.add(w.replace(/(ful|s|ed|ing)$/, '').slice(0, 6));
    }
  }
  return out;
}

let glossSep = ', ';
/** How meanings are joined for display: ', ' in English, '；' in Chinese. */
export function setGlossSeparator(sep: string): void {
  glossSep = sep;
}

export function glossText(glosses: string[]): string {
  return glosses.join(glossSep);
}

function overlaps(a: Set<string>, b: Set<string>): boolean {
  for (const w of a) if (b.has(w)) return true;
  return false;
}

// Gloss word sets are asked for again and again (every card against every other), so keep them.
const glossCache = new WeakMap<string[], Set<string>>();
function cachedGlossWords(gloss: string[]): Set<string> {
  let words = glossCache.get(gloss);
  if (!words) glossCache.set(gloss, (words = glossWords(gloss)));
  return words;
}

/** True when `other` could also be a right answer for `card`, so it must not be a distractor. */
export function conflicts(card: CardRef, other: CardRef): boolean {
  if (other.entry.id === card.entry.id) return true;
  if (other.entry.lemma === card.entry.lemma) return true;
  if (card.entry.related?.includes(other.entry.id) || other.entry.related?.includes(card.entry.id)) return true;
  return overlaps(cachedGlossWords(card.sense.glossEn ?? card.sense.gloss), cachedGlossWords(other.sense.glossEn ?? other.sense.gloss));
}

/**
 * `items` in order of `score` (lowest first, ties kept in their given order), exactly like a stable
 * sort, but produced lazily: a question needs only a few distractors, so instead of sorting the whole
 * word list each time, pick the next-closest with a linear scan. After a handful it sorts the rest.
 */
function* closestFirst<T>(items: T[], score: (x: T) => number): Generator<T> {
  const d = items.map(score);
  const taken = new Uint8Array(items.length);
  for (let n = 0; n < 16; n++) {
    let best = -1;
    for (let i = 0; i < items.length; i++) if (!taken[i] && (best < 0 || d[i] < d[best])) best = i;
    if (best < 0) return;
    taken[best] = 1;
    yield items[best];
  }
  const rest = items.map((x, i) => i).filter((i) => !taken[i]).sort((a, b) => d[a] - d[b] || a - b);
  for (const i of rest) yield items[i];
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Topic keywords per unit, from unit titles ("Body & health", "Body & wellbeing" share "body"). */
export type Topics = Map<number, Set<string>>;

const TITLE_STOP = new Set(['and', 'the', 'at', 'in', 'on', 'of', 'with', 'words', 'things', 'little', 'useful', 'everyday', 'key']);

export function unitTopics(units: { id: number; title: string }[]): Topics {
  const out: Topics = new Map();
  for (const u of units) {
    const words = u.title.toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/);
    out.set(u.id, new Set(words.filter((w) => w.length > 2 && !TITLE_STOP.has(w)).map((w) => w.replace(/s$/, ''))));
  }
  return out;
}

/**
 * How far `other` is in meaning from `card` (lower = closer, so a better distractor):
 * same part of speech first, then same unit, then a unit on the same topic, then nearby units.
 */
export function distance(card: CardRef, other: CardRef, topics?: Topics): number {
  const posGap = other.entry.pos === card.entry.pos ? 0 : 1000;
  const a = card.entry.unit;
  const b = other.entry.unit;
  if (a === b) return posGap;
  const ta = topics?.get(a);
  const tb = topics?.get(b);
  const sameTopic = !!ta && !!tb && overlaps(ta, tb);
  return posGap + (sameTopic ? 1 : 100) + Math.abs(a - b) / 100;
}

export function buildQuestion(card: CardRef, pool: CardRef[], direction: Direction, rng: Rng = Math.random, optionCount = 4, topics?: Topics): Question {
  const context = card.sense.examples[Math.floor(rng() * card.sense.examples.length)];
  const label = (c: CardRef) => (direction === 'ko-en' ? glossText(c.sense.gloss) : c.entry.lemma);
  const answer = label(card);

  // An option is only its displayed text, so block a text if ANY card showing that text could
  // also be right: 일 'work' looks like 일 'one'; 오다 and 내리다 share "(rain, snow) to fall".
  const blocked = new Set(pool.filter((o) => conflicts(card, o)).map(label));
  const usable = pool.filter((o) => !blocked.has(label(o)));
  // Prefer distractors close in meaning (same part of speech, same topic): they are harder and
  // more useful. Shuffle first so equally close words come out in a random order.
  const candidates = closestFirst(shuffle(usable, rng), (c) => distance(card, c, topics));
  const distractors: string[] = [];
  for (const c of candidates) {
    const text = label(c);
    if (text !== answer && !distractors.includes(text)) distractors.push(text);
    if (distractors.length === optionCount - 1) break;
  }

  const options = shuffle([answer, ...distractors], rng);
  return {
    card,
    direction,
    prompt: direction === 'ko-en' ? card.entry.lemma : glossText(card.sense.gloss),
    context,
    options,
    answerIndex: options.indexOf(answer),
  };
}

/**
 * Sentence question: the learner sees a Korean sentence (`context`, an example or a conversation
 * line) and picks its English translation. Wrong options are translations of sentences for words
 * close in meaning, so the learner has to understand the asked word, not just spot its topic.
 */
export function buildSentenceQuestion(card: CardRef, pool: CardRef[], context: Example, rng: Rng = Math.random, optionCount = 4, topics?: Topics, fromDialogue = false): Question {
  const answer = context.en;
  // Sentences of words that could also be right (homographs, synonyms) would be confusing; skip them.
  const candidates = closestFirst(shuffle(pool.filter((o) => !conflicts(card, o)), rng), (c) => distance(card, c, topics));
  const distractors: string[] = [];
  const usedEntries = new Set<string>();
  for (const c of candidates) {
    if (usedEntries.has(c.entry.id)) continue;
    // Match the kind of sentence: a conversation line gets conversation lines as wrong options.
    const lines = fromDialogue && c.sense.dialogues?.length ? c.sense.dialogues.map((d) => dialogueExample(d)) : c.sense.examples;
    const pick = lines[Math.floor(rng() * lines.length)];
    if (!pick || !pick.en || pick.en === answer || distractors.includes(pick.en)) continue;
    distractors.push(pick.en);
    usedEntries.add(c.entry.id);
    if (distractors.length === optionCount - 1) break;
  }
  const options = shuffle([answer, ...distractors], rng);
  return { card, direction: 'sentence', prompt: context.ko, context, options, answerIndex: options.indexOf(answer) };
}

/**
 * How a quiz question is asked: read the sentence, pick the Korean word, hear the sentence only,
 * or type the Korean word from its English meaning (using the word, not just recognising it).
 */
export type Mode = 'sentence' | 'en-ko' | 'listen' | 'write';

/**
 * New words are always asked as a sentence to read. Words already quizzed are split between
 * reading and picking the Korean word; with listening on, about 1 in 4 is heard instead of read;
 * with writing on, about 3 in 10 of the rest ask you to type the word.
 */
export function pickMode(isNew: boolean, listening: boolean, rng: Rng = Math.random, writing = false): Mode {
  if (isNew) return 'sentence';
  const r = rng();
  if (listening && r < 0.25) return 'listen';
  const rest = listening ? (r - 0.25) / 0.75 : r;
  if (!writing) return rest < 0.5 ? 'sentence' : 'en-ko';
  return rest < 0.35 ? 'sentence' : rest < 0.7 ? 'en-ko' : 'write';
}

/** Which course's script typed answers are in (set once at start). */
let script: CourseId = 'ko';
export function setCourseScript(c: CourseId): void {
  script = c;
}
export const courseScript = (): CourseId => script;

/** A typed answer reduced to the letters that count: Hangul in Korean, characters in Chinese. */
export function normaliseTyped(text: string): string {
  return script === 'zh' ? normaliseHan(text) : normaliseKo(text);
}

/** Hangul only: drops spaces, punctuation and anything typed in Latin letters. */
export function normaliseKo(text: string): string {
  return text.normalize('NFC').replace(/[^가-힣ㄱ-ㆎ]/g, '');
}

export type TypedResult = { verdict: 'right' } | { verdict: 'also'; lemma: string } | { verdict: 'wrong' };

const plainGloss = (g: string) => g.toLowerCase().replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();

/**
 * Checks a typed answer for a write question. The dictionary form is right; another word in the
 * app with exactly the same English meaning (a true synonym for the prompt) counts as right too,
 * and the learner is shown which word was wanted. `related` is not used: it also links opposites.
 */
export function checkTyped(typed: string, card: CardRef, pool: CardRef[]): TypedResult {
  if (script === 'zh' && checkTypedZh(typed, card.entry) !== 'wrong') return { verdict: 'right' };
  const t = normaliseTyped(typed);
  if (!t) return { verdict: 'wrong' };
  if (t === normaliseTyped(card.entry.lemma)) return { verdict: 'right' };
  const wanted = new Set(card.sense.gloss.map(plainGloss));
  const other = pool.find((o) => o.entry.id !== card.entry.id && normaliseTyped(o.entry.lemma) === t && o.sense.gloss.some((g) => wanted.has(plainGloss(g))));
  return other ? { verdict: 'also', lemma: other.entry.lemma } : { verdict: 'wrong' };
}

/** First syllable of the word, as a hint (phrases keep their spaces out of it). */
export function typedHint(lemma: string): string {
  const first = [...lemma.trim()][0] ?? '';
  return `${first}${'○'.repeat(Math.max([...lemma.replace(/\s/g, '')].length - 1, 0))}`;
}
