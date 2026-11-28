// Builds multiple-choice questions. Wrong options are chosen so they can never also be
// a correct answer: other meanings of the same spelling, linked words and synonyms are excluded.
import type { CardRef, Example } from './types';

export type Direction = 'ko-en' | 'en-ko';

export interface Question {
  card: CardRef;
  direction: Direction;
  /** Main prompt: the Korean word (ko-en) or the English meaning (en-ko). */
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

export function glossText(glosses: string[]): string {
  return glosses.join(', ');
}

function overlaps(a: Set<string>, b: Set<string>): boolean {
  for (const w of a) if (b.has(w)) return true;
  return false;
}

/** True when `other` could also be a right answer for `card`, so it must not be a distractor. */
export function conflicts(card: CardRef, other: CardRef): boolean {
  if (other.entry.id === card.entry.id) return true;
  if (other.entry.lemma === card.entry.lemma) return true;
  if (card.entry.related?.includes(other.entry.id) || other.entry.related?.includes(card.entry.id)) return true;
  return overlaps(glossWords(card.sense.gloss), glossWords(other.sense.gloss));
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function buildQuestion(card: CardRef, pool: CardRef[], direction: Direction, rng: Rng = Math.random, optionCount = 4): Question {
  const context = card.sense.examples[Math.floor(rng() * card.sense.examples.length)];
  const label = (c: CardRef) => (direction === 'ko-en' ? glossText(c.sense.gloss) : c.entry.lemma);
  const answer = label(card);

  // For Korean options only the spelling is shown, so a spelling is unusable if ANY word with
  // that spelling, in ANY of its meanings, could also be right (일 'work' looks like 일 'one').
  const id = (o: CardRef) => (direction === 'en-ko' ? o.entry.lemma : o.key);
  const blocked = new Set(pool.filter((o) => conflicts(card, o)).map(id));
  const usable = pool.filter((o) => !blocked.has(id(o)));
  // Prefer distractors with the same part of speech: they are harder and more useful.
  const candidates = shuffle(usable, rng).sort(
    (a, b) => Number(b.entry.pos === card.entry.pos) - Number(a.entry.pos === card.entry.pos),
  );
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
