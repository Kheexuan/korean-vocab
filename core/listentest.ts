// Listening test: a short scored test you take by ear, separate from the spaced-repetition quiz.
// Three kinds of question, all heard before anything is shown:
//   word      – hear a word, pick how it is written (wrong options look and sound close);
//   sentence  – hear an example sentence, pick its meaning;
//   dialogue  – hear a two-line exchange, pick what the reply meant;
//   dictation – hear a word, type it (optional: needs a Korean keyboard).
import { buildSentenceQuestion, normaliseKo, type Rng, type Topics } from './quiz';
import type { CardRef, DialogueLine } from './types';

export type ListenKind = 'word' | 'sentence' | 'dialogue' | 'dictation';

export interface ListenItem {
  kind: ListenKind;
  card: CardRef;
  /** Korean text to play, in order (one item, or the two lines of a conversation). */
  audio: string[];
  /** Choices to pick from (empty for dictation, where the answer is typed). */
  options: string[];
  /** Index of the right option (-1 for dictation). */
  answerIndex: number;
  /** Shown after answering: what was said, with translations. */
  reveal: DialogueLine[];
}

const BASE = 0xac00;
// Final jamo index → the final it is heard as (ㄺ → ㄱ, ㄻ → ㅁ, ㄿ ㅄ → ㅂ, ㅅ ㅆ ㅈ ㅊ ㅌ ㅎ → ㄷ …).
const FINAL_SOUND = [0, 1, 1, 1, 4, 4, 4, 7, 8, 1, 16, 8, 8, 8, 17, 8, 16, 17, 17, 7, 7, 21, 7, 7, 1, 7, 17, 7];

/** Syllables as [initial, vowel, final] jamo indexes; non-Hangul characters are skipped. */
export function syllables(text: string): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (const ch of text) {
    const c = ch.charCodeAt(0) - BASE;
    if (c < 0 || c > 11171) continue;
    out.push([Math.floor(c / 588), Math.floor((c % 588) / 28), c % 28]);
  }
  return out;
}

/**
 * Rough sound key: finals are reduced to the seven sounds Korean actually ends a syllable with
 * (ㅅ ㅆ ㅈ ㅊ ㅌ ㅎ → ㄷ, ㅋ ㄲ → ㄱ, ㅍ → ㅂ …), so 낫다 and 낮다 get the same key.
 * Two words with the same key could sound alike, so one is never a wrong option for the other.
 */
export function soundKey(text: string): string {
  return syllables(text)
    .map(([i, v, f]) => `${i}.${v}.${FINAL_SOUND[f]}`)
    .join('|');
}

/** How different two words look: jamo edits, syllable by syllable (lower = closer). */
export function jamoDistance(a: string, b: string): number {
  return sylDistance(syllables(a), syllables(b));
}

function sylDistance(x: [number, number, number][], y: [number, number, number][]): number {
  const d: number[][] = Array.from({ length: x.length + 1 }, (_, i) => Array.from({ length: y.length + 1 }, (_, j) => (i === 0 ? j * 3 : j === 0 ? i * 3 : 0)));
  for (let i = 1; i <= x.length; i++)
    for (let j = 1; j <= y.length; j++) {
      const sub = x[i - 1].reduce((n, part, k) => n + (part === y[j - 1][k] ? 0 : 1), 0);
      d[i][j] = Math.min(d[i - 1][j] + 3, d[i][j - 1] + 3, d[i - 1][j - 1] + sub);
    }
  return d[x.length][y.length];
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Every single-word lemma, prepared once: syllables and sound key, grouped by length. */
export type WordBank = Map<number, { l: string; syl: [number, number, number][]; key: string }[]>;

export function wordBank(lemmas: string[]): WordBank {
  const bank: WordBank = new Map();
  for (const l of new Set(lemmas)) {
    if (l.includes(' ')) continue;
    const syl = syllables(l);
    if (!bank.has(syl.length)) bank.set(syl.length, []);
    bank.get(syl.length)!.push({ l, syl, key: soundKey(l) });
  }
  return bank;
}

/** Hear-a-word question: three wrong spellings close to the word, none that could sound the same. */
export function buildWordItem(card: CardRef, bank: WordBank, rng: Rng): ListenItem {
  const word = card.entry.lemma;
  const syl = syllables(word);
  const key = soundKey(word);
  const pron = card.entry.pron ? soundKey(card.entry.pron) : key;
  // Same number of syllables first; fall back to one more or fewer for rare lengths.
  let same = (bank.get(syl.length) ?? []).filter((w) => w.l !== word && w.key !== key && w.key !== pron);
  if (same.length < 3) same = [...same, ...[syl.length - 1, syl.length + 1].flatMap((n) => bank.get(n) ?? []).filter((w) => w.key !== key && w.key !== pron)];
  const close = shuffle(same, rng)
    .map((w) => ({ l: w.l, d: sylDistance(syl, w.syl) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3)
    .map((x) => x.l);
  const options = shuffle([word, ...close], rng);
  const ex = card.sense.examples[0];
  return {
    kind: 'word',
    card,
    audio: [word],
    options,
    answerIndex: options.indexOf(word),
    reveal: [{ s: 'A', ko: word, en: card.sense.gloss.join(', ') }, ...(ex ? [{ s: 'A' as const, ko: ex.ko, en: ex.en }] : [])],
  };
}

export function buildSentenceItem(card: CardRef, pool: CardRef[], rng: Rng, topics?: Topics): ListenItem {
  const ex = card.sense.examples[Math.floor(rng() * card.sense.examples.length)];
  const q = buildSentenceQuestion(card, pool, ex, rng, 4, topics);
  return { kind: 'sentence', card, audio: [ex.ko], options: q.options, answerIndex: q.answerIndex, reveal: [{ s: 'A', ko: ex.ko, en: ex.en }] };
}

/** Hear the first two lines of a conversation, then pick what the reply meant. */
export function buildDialogueItem(card: CardRef, pool: CardRef[], rng: Rng, topics?: Topics): ListenItem | null {
  const ds = (card.sense.dialogues ?? []).filter((d) => d.lines.length >= 2);
  if (!ds.length) return null;
  const [a, b] = ds[Math.floor(rng() * ds.length)].lines;
  const q = buildSentenceQuestion(card, pool, { ko: b.ko, en: b.en, form: '', level: 'haeyo' }, rng, 4, topics, true);
  return { kind: 'dialogue', card, audio: [a.ko, b.ko], options: q.options, answerIndex: q.answerIndex, reveal: [a, b] };
}

/** Hear a word and type it. */
export function buildDictationItem(card: CardRef): ListenItem {
  const word = card.entry.lemma;
  const ex = card.sense.examples[0];
  return {
    kind: 'dictation',
    card,
    audio: [word],
    options: [],
    answerIndex: -1,
    reveal: [{ s: 'A', ko: word, en: card.sense.gloss.join(', ') }, ...(ex ? [{ s: 'A' as const, ko: ex.ko, en: ex.en }] : [])],
  };
}

/**
 * Marks a typed dictation answer. 'sound' = spelled differently but it would sound the same
 * (낫다 for 낮다): not counted as right, but the learner is told their ear was right.
 */
export function checkDictation(typed: string, word: string, pron?: string): 'right' | 'sound' | 'wrong' {
  const t = normaliseKo(typed);
  if (!t) return 'wrong';
  if (t === normaliseKo(word)) return 'right';
  const key = soundKey(t);
  return key && (key === soundKey(word) || (pron && key === soundKey(pron))) ? 'sound' : 'wrong';
}

/** Order of question kinds in a 10-question test: easier (words) first, conversations last. */
export const TEST_PLAN: ListenKind[] = ['word', 'word', 'word', 'word', 'sentence', 'sentence', 'sentence', 'dialogue', 'dialogue', 'dialogue'];
/** The same test with two of the word questions typed instead of picked. */
export const DICTATION_PLAN: ListenKind[] = ['word', 'word', 'dictation', 'dictation', 'sentence', 'sentence', 'sentence', 'dialogue', 'dialogue', 'dialogue'];

/**
 * Builds a test from `source` (the words being tested: learned words, or the current unit) with
 * wrong options drawn from `pool` (every card in the app). A word is asked at most once.
 */
export function buildListenTest(source: CardRef[], pool: CardRef[], rng: Rng = Math.random, topics?: Topics, plan: ListenKind[] = TEST_PLAN): ListenItem[] {
  const bank = wordBank(pool.map((c) => c.entry.lemma));
  const order = shuffle(source, rng);
  const used = new Set<string>();
  const items: ListenItem[] = [];
  for (const kind of plan) {
    for (const card of order) {
      if (used.has(card.entry.id)) continue;
      if ((kind === 'word' || kind === 'dictation') && card.entry.lemma.includes(' ')) continue;
      const item =
        kind === 'word'
          ? buildWordItem(card, bank, rng)
          : kind === 'dictation'
            ? buildDictationItem(card)
            : kind === 'sentence'
              ? buildSentenceItem(card, pool, rng, topics)
              : buildDialogueItem(card, pool, rng, topics);
      if (!item || (kind !== 'dictation' && item.options.length < 4)) continue;
      used.add(card.entry.id);
      items.push(item);
      break;
    }
  }
  return items;
}
