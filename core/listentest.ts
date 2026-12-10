// Listening test and writing practice: short scored tests, separate from the spaced-repetition quiz.
// The listening test only asks you to pick, all by ear:
//   word      – hear a word, pick how it is written (wrong options look and sound close);
//   sentence  – hear an example sentence, pick its meaning;
//   dialogue  – hear a two-line exchange, pick what the reply meant.
// Writing practice asks you to type Korean (needs a Korean keyboard):
//   spell     – read the English meaning and example, type the Korean word;
//   dictation – hear a word, type it;
//   phrase    – hear a short sentence, type it all.
import { buildSentenceQuestion, courseScript, glossText, normaliseTyped, type Rng, type Topics } from './quiz';
import { checkTypedZh, hasHan, normaliseHan, pinyinPlain } from './pinyin';
import type { CardRef, DialogueLine } from './types';

export type ListenKind = 'word' | 'sentence' | 'dialogue' | 'spell' | 'dictation' | 'phrase';

export interface ListenItem {
  kind: ListenKind;
  card: CardRef;
  /** Korean text to play, in order (one item, or the two lines of a conversation). */
  audio: string[];
  /** What to type, for spell and dictation (the word) and phrase (the sentence). */
  target?: string;
  /** Pinyin of the target sentence (Chinese course), so it can be typed in pinyin too. */
  rom?: string;
  /** For spell: the English meaning and an English example to work from (nothing is played). */
  clue?: { gloss: string; en?: string };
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
  // Chinese: one character = one syllable; two characters differ by 1 when they are not the same.
  if (courseScript() === 'zh') return [...normaliseHan(text)].map((c) => [c.codePointAt(0)!, 0, 0]);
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

/** `roms` (pinyin, same order as `lemmas`) is needed in the Chinese course, where it gives the sound key. */
export function wordBank(lemmas: string[], roms: string[] = []): WordBank {
  const bank: WordBank = new Map();
  const seen = new Set<string>();
  for (const [i, l] of lemmas.entries()) {
    if (l.includes(' ') || seen.has(l)) continue;
    seen.add(l);
    const syl = syllables(l);
    if (!bank.has(syl.length)) bank.set(syl.length, []);
    bank.get(syl.length)!.push({ l, syl, key: courseScript() === 'zh' ? pinyinPlain(roms[i] ?? '') : soundKey(l) });
  }
  return bank;
}

/** Hear-a-word question: three wrong spellings close to the word, none that could sound the same. */
export function buildWordItem(card: CardRef, bank: WordBank, rng: Rng): ListenItem {
  const word = card.entry.lemma;
  const syl = syllables(word);
  // Chinese: words with the same pinyin (tones aside) could sound alike, so they are never options.
  const key = courseScript() === 'zh' ? pinyinPlain(card.entry.rom) : soundKey(word);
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
    reveal: [{ s: 'A', ko: word, en: glossText(card.sense.gloss) }, ...(ex ? [{ s: 'A' as const, ko: ex.ko, en: ex.en }] : [])],
  };
}

export function buildSentenceItem(card: CardRef, pool: CardRef[], rng: Rng, topics?: Topics): ListenItem | null {
  const ex = card.sense.examples[Math.floor(rng() * card.sense.examples.length)];
  // No translation yet in the chosen language: this card can't be a sentence question.
  if (!ex?.en) return null;
  const q = buildSentenceQuestion(card, pool, ex, rng, 4, topics);
  return { kind: 'sentence', card, audio: [ex.ko], options: q.options, answerIndex: q.answerIndex, reveal: [{ s: 'A', ko: ex.ko, en: ex.en }] };
}

/** Hear the first two lines of a conversation, then pick what the reply meant. */
export function buildDialogueItem(card: CardRef, pool: CardRef[], rng: Rng, topics?: Topics): ListenItem | null {
  const ds = (card.sense.dialogues ?? []).filter((d) => d.lines.length >= 2);
  if (!ds.length) return null;
  const [a, b] = ds[Math.floor(rng() * ds.length)].lines;
  if (!b.en) return null;
  const q = buildSentenceQuestion(card, pool, { ko: b.ko, en: b.en, form: '', level: 'haeyo' }, rng, 4, topics, true);
  return { kind: 'dialogue', card, audio: [a.ko, b.ko], options: q.options, answerIndex: q.answerIndex, reveal: [a, b] };
}

/** Read the English meaning (and an example in English) and type the Korean word. Nothing is played first. */
export function buildSpellItem(card: CardRef): ListenItem {
  const word = card.entry.lemma;
  const ex = card.sense.examples[0];
  return {
    kind: 'spell',
    card,
    target: word,
    clue: { gloss: glossText(card.sense.gloss), en: ex?.en || undefined },
    audio: [],
    options: [],
    answerIndex: -1,
    reveal: [{ s: 'A', ko: word, en: glossText(card.sense.gloss) }, ...(ex ? [{ s: 'A' as const, ko: ex.ko, en: ex.en }] : [])],
  };
}

/** Hear a word and type it. */
export function buildDictationItem(card: CardRef): ListenItem {
  const word = card.entry.lemma;
  const ex = card.sense.examples[0];
  return {
    kind: 'dictation',
    card,
    target: word,
    audio: [word],
    options: [],
    answerIndex: -1,
    reveal: [{ s: 'A', ko: word, en: glossText(card.sense.gloss) }, ...(ex ? [{ s: 'A' as const, ko: ex.ko, en: ex.en }] : [])],
  };
}

/**
 * Marks a typed dictation answer. 'sound' = spelled differently but it would sound the same
 * (낫다 for 낮다): not counted as right, but the learner is told their ear was right.
 */
export function checkDictation(typed: string, word: string, pron?: string): 'right' | 'sound' | 'wrong' {
  // Chinese: `pron` is the word's pinyin; the characters or the pinyin (tones optional) are right.
  if (courseScript() === 'zh') return checkTypedZh(typed, { lemma: word, rom: pron ?? '' }) === 'wrong' ? 'wrong' : 'right';
  const t = normaliseTyped(typed);
  if (!t) return 'wrong';
  if (t === normaliseTyped(word)) return 'right';
  const key = soundKey(t);
  return key && (key === soundKey(word) || (pron && key === soundKey(pron))) ? 'sound' : 'wrong';
}

/** Sentences short enough to type from one hearing: 4–14 syllables, Hangul only (no digits or Latin letters). */
export const PHRASE_MIN = 4;
export const PHRASE_MAX = 14;

export function typeable(ko: string): boolean {
  if (/[0-9A-Za-z]/.test(ko)) return false;
  if (courseScript() === 'zh') {
    const n = normaliseHan(ko).length;
    return n >= 3 && n <= 12;
  }
  const n = syllables(ko).length;
  return n >= PHRASE_MIN && n <= PHRASE_MAX;
}

/** Hear a short sentence and type it: the shortest typeable example or conversation line of the card. */
export function buildPhraseItem(card: CardRef, rng: Rng): ListenItem | null {
  const lines: DialogueLine[] = [
    ...card.sense.examples.map((e) => ({ s: 'A' as const, ko: e.ko, en: e.en, rom: e.rom })),
    ...(card.sense.dialogues ?? []).flatMap((d) => d.lines),
  ].filter((l) => typeable(l.ko));
  if (!lines.length) return null;
  // Prefer short lines, but not always the same one: pick among the shortest two.
  const short = [...lines].sort((a, b) => syllables(a.ko).length - syllables(b.ko).length).slice(0, 2);
  const line = short[Math.floor(rng() * short.length)];
  return { kind: 'phrase', card, target: line.ko, ...(line.rom ? { rom: line.rom } : {}), audio: [line.ko], options: [], answerIndex: -1, reveal: [{ s: 'A', ko: line.ko, en: line.en }] };
}

export interface PhraseMark {
  /** One character of the sentence as written (spaces and punctuation included). */
  ch: string;
  /** False for a syllable the typed answer missed or got wrong. Spaces and punctuation are always true. */
  ok: boolean;
}

export interface PhraseResult {
  verdict: 'right' | 'sound' | 'close' | 'wrong';
  /** Syllables right, out of the sentence's syllables. */
  right: number;
  of: number;
  marks: PhraseMark[];
}

/**
 * Marks a typed sentence. Spaces and punctuation are ignored. 'sound' = spelled differently but
 * every syllable sounds the same; 'close' = at most one syllable in five off (counted as wrong,
 * but the learner sees they nearly had it). `marks` shows which syllables of the sentence were missed.
 */
export function checkPhrase(typed: string, target: string, rom?: string): PhraseResult {
  const chars = [...target.normalize('NFC')];
  // Chinese typed in pinyin (no characters): right when it is the sentence's pinyin, tones optional.
  if (courseScript() === 'zh' && rom && !hasHan(typed) && checkTypedZh(typed, { lemma: target, rom }) !== 'wrong') {
    const of = chars.filter(hasHan).length;
    return { verdict: 'right', right: of, of, marks: chars.map((ch) => ({ ch, ok: true })) };
  }
  const t = [...normaliseTyped(typed)];
  const isSyl = (c: string) => (courseScript() === 'zh' ? hasHan(c) : /[가-힣]/.test(c));
  const goal = chars.filter(isSyl);
  // Longest common subsequence of syllables: the target syllables it keeps were heard right.
  const L: number[][] = Array.from({ length: goal.length + 1 }, () => new Array(t.length + 1).fill(0));
  for (let i = goal.length - 1; i >= 0; i--)
    for (let j = t.length - 1; j >= 0; j--) L[i][j] = goal[i] === t[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const hit = new Array(goal.length).fill(false);
  for (let i = 0, j = 0; i < goal.length && j < t.length; ) {
    if (goal[i] === t[j]) {
      hit[i] = true;
      i++;
      j++;
    } else if (L[i + 1][j] >= L[i][j + 1]) i++;
    else j++;
  }
  let k = 0;
  const marks = chars.map((ch) => (isSyl(ch) ? { ch, ok: hit[k++] } : { ch, ok: true }));
  const right = hit.filter(Boolean).length;
  const exact = t.join('') === goal.join('');
  const errors = Math.max(goal.length, t.length) - right;
  const verdict = exact
    ? 'right'
    : courseScript() === 'ko' && t.length && soundKey(t.join('')) === soundKey(goal.join(''))
      ? 'sound'
      : t.length && errors * 5 <= goal.length
        ? 'close'
        : 'wrong';
  return { verdict, right, of: goal.length, marks };
}

/** Order of question kinds in a 10-question test: easier (words) first, conversations last. */
export const TEST_PLAN: ListenKind[] = ['word', 'word', 'word', 'word', 'sentence', 'sentence', 'sentence', 'dialogue', 'dialogue', 'dialogue'];
/** Writing practice: type words from their meaning, then words and short sentences you hear. */
export const WRITE_PLAN: ListenKind[] = ['spell', 'spell', 'spell', 'spell', 'dictation', 'dictation', 'dictation', 'phrase', 'phrase', 'phrase'];
/** Writing practice on a device with no Korean voice: words from their meaning only. */
export const SPELL_PLAN: ListenKind[] = Array(10).fill('spell');

/**
 * Builds a test from `source` (the words being tested: learned words, or the current unit) with
 * wrong options drawn from `pool` (every card in the app). A word is asked at most once.
 */
export function buildListenTest(source: CardRef[], pool: CardRef[], rng: Rng = Math.random, topics?: Topics, plan: ListenKind[] = TEST_PLAN): ListenItem[] {
  const bank = wordBank(pool.map((c) => c.entry.lemma), pool.map((c) => c.entry.rom));
  const order = shuffle(source, rng);
  const used = new Set<string>();
  const items: ListenItem[] = [];
  for (const planned of plan) {
    // Sentence and conversation questions need translations; where none can be built (a language
    // whose sentences aren't translated yet), ask a word question instead.
    const kinds: ListenKind[] = planned === 'sentence' || planned === 'dialogue' ? [planned, 'word'] : [planned];
    kinds.some((kind) => {
    for (const card of order) {
      if (used.has(card.entry.id)) continue;
      if ((kind === 'word' || kind === 'dictation' || kind === 'spell') && card.entry.lemma.includes(' ')) continue;
      const item =
        kind === 'word'
          ? buildWordItem(card, bank, rng)
          : kind === 'spell'
            ? buildSpellItem(card)
          : kind === 'dictation'
            ? buildDictationItem(card)
            : kind === 'phrase'
              ? buildPhraseItem(card, rng)
              : kind === 'sentence'
                ? buildSentenceItem(card, pool, rng, topics)
                : buildDialogueItem(card, pool, rng, topics);
      if (!item || (item.answerIndex >= 0 && item.options.length < 4)) continue;
      used.add(card.entry.id);
      items.push(item);
      return true;
    }
    return false;
    });
  }
  return items;
}
