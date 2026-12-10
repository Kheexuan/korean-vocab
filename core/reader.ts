// Reader: splits pasted Korean text into words and finds each word's dictionary entry.
//
// Matching, from most to least certain:
//  1. Exact word shapes seen in the app's own sentences (example `form`s, entry `forms`,
//     and every word of the word-by-word breakdown, which already links parts to entries).
//  2. The same, after removing particles (은/는, 이/가, 에서, 까지 …).
//  3. Rules that undo common verb and adjective endings (갔어요 → 가다, 고마워 → 고맙다).
//     These are guesses and are marked `sure: false`.
import type { Entry } from './types';
import { isHanPiece, splitZh } from './zhsplit';

/** One piece of a word: form, meaning, entry id, and pinyin (`r`) in the Chinese course. */
export interface Part { f: string; g: string; id?: string; r?: string }
export interface WordParts { w: string; p: Part[] }
export type Breakdown = Record<string, WordParts[]>;

interface Known { ids: string[]; parts?: Part[] }

export interface ReaderIndex {
  /** Exact word shape → entries (and its word-by-word parts when known). */
  surfaces: Map<string, Known>;
  /** Dictionary form → entries. */
  lemmas: Map<string, string[]>;
  /** Phrases with a space ("많이 드세요") → entries. */
  phrases: Map<string, string[]>;
  /** Particle → its meaning, taken from the breakdown. */
  particles: Map<string, string>;
  /**
   * For entries that share a spelling with another entry: the other entries their own example
   * sentences use, with counts (눈 "snow" → 오다, 쌓이다 …; 눈 "eye" → 아프다, 감다 …).
   */
  contexts: Map<string, Map<string, number>>;
  /** Entry → the other entries with the same spelling (눈 eye ↔ 눈 snow). */
  siblings: Map<string, string[]>;
}

export interface Token {
  text: string;
  /** 'word' = Korean word; 'other' = spaces, punctuation, Latin letters, numbers. */
  kind: 'word' | 'other';
  /** Matching entries, best first. Empty when the word isn't in the app. */
  ids: string[];
  /** Word-by-word parts, when known. */
  parts?: Part[];
  /** False when the match comes from the guessing rules. */
  sure: boolean;
  /** Set when the spelling has several meanings and the words around it picked the first one. */
  byContext?: boolean;
}

// Particles and other endings that attach to nouns, longest first so 에서 wins over 서.
const PARTICLES = [
  '에서는', '에게서', '한테서', '으로는', '에서도', '까지는', '부터는',
  '에서', '에게', '한테', '으로', '까지', '부터', '보다', '처럼', '이랑', '하고', '께서', '마다', '밖에', '이나', '이요', '대로', '든지', '라고', '이에요', '예요', '이야', '이고', '이지만',
  '은', '는', '이', '가', '을', '를', '에', '도', '만', '의', '로', '와', '과', '랑', '나', '께', '요', '들', '야', '아',
].sort((a, b) => b.length - a.length);

const add = <K, V>(map: Map<K, V[]>, key: K, value: V) => {
  const list = map.get(key);
  if (!list) map.set(key, [value]);
  else if (!list.includes(value)) list.push(value);
};

export function buildIndex(entries: Entry[], breakdown: Breakdown = {}): ReaderIndex {
  const surfaces = new Map<string, Known>();
  const lemmas = new Map<string, string[]>();
  const phrases = new Map<string, string[]>();
  const particles = new Map<string, string>();

  const addSurface = (w: string, id: string) => {
    if (!w) return;
    if (w.includes(' ')) return add(phrases, w, id);
    const k = surfaces.get(w);
    if (!k) surfaces.set(w, { ids: [id] });
    else if (!k.ids.includes(id)) k.ids.push(id);
  };

  // Shapes the app knows for sure belong to an entry come first.
  for (const e of entries) {
    if (e.lemma.includes(' ')) add(phrases, e.lemma, e.id);
    else add(lemmas, e.lemma, e.id);
    addSurface(e.lemma, e.id);
    for (const f of e.forms ?? []) addSurface(f, e.id);
    for (const s of e.senses) {
      for (const ex of s.examples) addSurface(ex.form, e.id);
      for (const d of s.dialogues ?? []) addSurface(d.form, e.id);
    }
  }

  // Every word of the example sentences, with its parts.
  for (const words of Object.values(breakdown)) {
    for (const { w, p } of words) {
      const k = surfaces.get(w) ?? { ids: [] };
      if (!k.parts) k.parts = p;
      for (const part of p) if (part.id && !k.ids.includes(part.id)) k.ids.push(part.id);
      surfaces.set(w, k);
      p.forEach((part, i) => {
        if (i > 0 && !part.id && PARTICLES.includes(part.f) && !particles.has(part.f)) particles.set(part.f, part.g);
      });
    }
  }
  // Context for words spelled the same: which other words each one's own sentences use.
  const shared = new Set([...lemmas.values()].filter((ids) => ids.length > 1).flat());
  const contexts = new Map<string, Map<string, number>>();
  for (const [key, words] of Object.entries(breakdown)) {
    const owner = key.split(':')[0];
    if (!shared.has(owner)) continue;
    const bag = contexts.get(owner) ?? new Map<string, number>();
    for (const { p } of words) for (const part of p) if (part.id && part.id !== owner) bag.set(part.id, (bag.get(part.id) ?? 0) + 1);
    contexts.set(owner, bag);
  }
  const siblings = new Map<string, string[]>();
  for (const ids of lemmas.values()) if (ids.length > 1) for (const id of ids) siblings.set(id, ids.filter((x) => x !== id));
  return { surfaces, lemmas, phrases, particles, contexts, siblings };
}

/**
 * Words with several meanings (눈 eye / snow): puts first the meaning whose own example sentences
 * use the most of the words around it (up to `window` words either side, in the same sentence).
 * Ties keep the order.
 */
export function rankByContext(tokens: Token[], index: ReaderIndex, window = 8): Token[] {
  const words: Token[] = [];
  const sentenceOf: number[] = [];
  let sentence = 0;
  for (const t of tokens) {
    if (t.kind === 'word') {
      words.push(t);
      sentenceOf.push(sentence);
    } else if (/[.!?。\n]/.test(t.text)) sentence++;
  }
  // A word shape seen with only one meaning (차를 in a tea sentence) can still be the other one.
  for (const t of words) {
    const extra = t.ids.flatMap((id) => index.siblings.get(id) ?? []).filter((id) => !t.ids.includes(id));
    if (extra.length) t.ids = [...new Set([...t.ids, ...extra])];
  }
  words.forEach((t, wi) => {
    if (t.ids.length < 2) return;
    const near = words
      .slice(Math.max(0, wi - window), wi + window + 1)
      .filter((x) => x !== t && sentenceOf[words.indexOf(x)] === sentenceOf[wi])
      .flatMap((x) => x.ids);
    const score = (id: string) => near.reduce((n, other) => n + (index.contexts.get(id)?.get(other) ?? 0), 0);
    const scored = t.ids.map((id, i) => ({ id, i, s: score(id) })).sort((a, b) => b.s - a.s || a.i - b.i);
    if (scored[0].s > (scored[1]?.s ?? 0)) {
      t.ids = scored.map((x) => x.id);
      t.byContext = true;
      // Parts taken from a sentence with the other meaning would contradict the choice.
      if (t.parts?.some((p) => p.id && p.id !== t.ids[0] && t.ids.includes(p.id))) t.parts = undefined;
    }
  });
  return tokens;
}

// ---------- Hangul helpers ----------

const BASE = 0xac00;
const FINALS = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const MEDIALS = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'];

interface Syl { i: number; m: string; f: string }

function split(ch: string): Syl | null {
  const c = ch.charCodeAt(0) - BASE;
  if (c < 0 || c > 11171) return null;
  return { i: Math.floor(c / 588), m: MEDIALS[Math.floor((c % 588) / 28)], f: FINALS[c % 28] };
}

function join(s: Syl): string {
  return String.fromCharCode(BASE + s.i * 588 + MEDIALS.indexOf(s.m) * 28 + FINALS.indexOf(s.f));
}

const I_NG = 11; // ㅇ as the first sound
const I_R = 5; // ㄹ

/** Dictionary-form candidates for a word stem as it appears in text (갔 → 가다, 고마워 → 고맙다). */
export function stemCandidates(prefix: string): string[] {
  const out: string[] = [];
  const head = prefix.slice(0, -1);
  const last = split(prefix[prefix.length - 1]);
  if (!last) return out;
  const push = (stem: string) => {
    const c = stem + '다';
    if (!out.includes(c)) out.push(c);
  };
  push(prefix);
  // Endings that sit in the last syllable's final consonant: 갔/간/갈/갑니다/감 → 가.
  const bases: Syl[] = [last];
  if (['ㅆ', 'ㄴ', 'ㄹ', 'ㅂ', 'ㅁ'].includes(last.f)) bases.push({ ...last, f: '' });
  for (const b of bases) {
    const plain = head + join(b);
    if (b !== last) push(plain);
    if (b.f) continue;
    const prev = head ? split(head[head.length - 1]) : null;
    const headBefore = head.slice(0, -1);
    // Contracted vowels: 해 → 하, 와/봐 → 오/보, 배워 → 배우, 마셔 → 마시, 돼 → 되.
    if (b.m === 'ㅐ' && b.i === 18) push(head + '하'); // 해 → 하 (ㅎ = 18)
    if (b.m === 'ㅘ') push(head + join({ ...b, m: 'ㅗ' }));
    if (b.m === 'ㅝ') push(head + join({ ...b, m: 'ㅜ' }));
    if (b.m === 'ㅕ') push(head + join({ ...b, m: 'ㅣ' }));
    if (b.m === 'ㅙ') push(head + join({ ...b, m: 'ㅚ' }));
    // ㅂ irregular: 고마워 → 고맙, 추워 → 춥, 도와 → 돕.
    if (prev && !prev.f && b.i === I_NG && (b.m === 'ㅝ' || b.m === 'ㅘ')) push(headBefore + join({ ...prev, f: 'ㅂ' }));
    // 으 dropped: 바빠 → 바쁘, 써 → 쓰, 예뻐 → 예쁘.
    if (b.m === 'ㅏ' || b.m === 'ㅓ') push(head + join({ ...b, m: 'ㅡ' }));
    // 르 irregular: 몰라 → 모르, 불러 → 부르.
    if (prev?.f === 'ㄹ' && b.i === I_R && (b.m === 'ㅏ' || b.m === 'ㅓ')) push(headBefore + join({ ...prev, f: '' }) + '르');
    // ㄹ dropped before ㄴ/ㅂ/ㅅ: 사는 → 살, 만드세요 → 만들.
    push(head + join({ ...b, f: 'ㄹ' }));
  }
  // ㄷ irregular: 들어요 → 듣, 걸어 → 걷.
  if (last.f === 'ㄹ') push(head + join({ ...last, f: 'ㄷ' }));
  // ㅎ irregular: 그래 → 그렇, 빨간 → 빨갛.
  if (last.f === '' && last.m === 'ㅐ') push(head + join({ ...last, m: 'ㅓ', f: 'ㅎ' }), );
  if (last.f === 'ㄴ' || last.f === '') push(head + join({ ...last, f: 'ㅎ' }));
  return out;
}

/** Splits a run of particles off the end: 학교에서는 → ['에서', '는']. Null if `rest` isn't only particles. */
function particleChain(rest: string): string[] | null {
  const out: string[] = [];
  let r = rest;
  while (r) {
    const p = PARTICLES.find((x) => r.endsWith(x));
    if (!p) return null;
    out.unshift(p);
    r = r.slice(0, -p.length);
  }
  return out;
}

// What a verb ending may start with, to keep 1-syllable guesses (가 → 가다) from firing on any noun.
const ENDING_START = new Set('요고서면는니세시지자기도러려겠게죠네습으아어았었였해했한할합음던든다라냐'.split(''));

function lookup(word: string, index: ReaderIndex): Omit<Token, 'text' | 'kind'> {
  const exact = index.surfaces.get(word);
  if (exact?.ids.length) return { ids: exact.ids, parts: exact.parts, sure: true };

  // Known word + particles: 친구랑, 학교에서는.
  for (let i = word.length - 1; i >= 1; i--) {
    const chain = particleChain(word.slice(i));
    if (!chain) continue;
    const base = word.slice(0, i);
    const k = index.surfaces.get(base);
    if (k?.ids.length) {
      const parts = [...(k.parts ?? [{ f: base, g: '', id: k.ids[0] }]), ...chain.map((p) => ({ f: p, g: index.particles.get(p) ?? 'particle' }))];
      return { ids: k.ids, parts, sure: true };
    }
  }

  // Guess from the longest stem: 기다렸어요 → 기다리다.
  for (let i = word.length; i >= 1; i--) {
    const prefix = word.slice(0, i);
    const rest = word.slice(i);
    const restIsParticles = particleChain(rest) !== null;
    if ((i >= 2 || restIsParticles) && index.lemmas.has(prefix) && (i >= 2 || rest === '' || restIsParticles)) {
      return { ids: index.lemmas.get(prefix)!, sure: false };
    }
    if (i === 1 && rest && !ENDING_START.has(rest[0])) continue;
    for (const c of stemCandidates(prefix)) {
      const ids = index.lemmas.get(c);
      if (ids) return { ids, sure: false };
    }
  }
  return { ids: [], parts: exact?.parts, sure: false };
}

const WORD = /[가-힣]+/g;

/** Splits text into tokens and matches each Korean word to entries. */
export function analyse(text: string, index: ReaderIndex): Token[] {
  const words: { text: string; start: number }[] = [];
  for (const m of text.matchAll(WORD)) words.push({ text: m[0], start: m.index! });

  const tokens: Token[] = [];
  let pos = 0;
  const other = (end: number) => {
    if (end > pos) tokens.push({ text: text.slice(pos, end), kind: 'other', ids: [], sure: false });
  };
  for (let wi = 0; wi < words.length; wi++) {
    const w = words[wi];
    // Phrases of 2–3 words separated by single spaces: 많이 드세요, 잘 먹겠습니다.
    let matched = false;
    for (let n = 3; n >= 2 && !matched; n--) {
      const group = words.slice(wi, wi + n);
      if (group.length < n) continue;
      const end = group[n - 1].start + group[n - 1].text.length;
      const span = text.slice(w.start, end);
      if (!/^[가-힣]+( [가-힣]+)+$/.test(span)) continue;
      const ids = index.phrases.get(span);
      if (ids) {
        other(w.start);
        tokens.push({ text: span, kind: 'word', ids, sure: true });
        pos = end;
        wi += n - 1;
        matched = true;
      }
    }
    if (matched) continue;
    other(w.start);
    tokens.push({ text: w.text, kind: 'word', ...lookup(w.text, index) });
    pos = w.start + w.text.length;
  }
  other(text.length);
  return rankByContext(tokens, index);
}

/** Chinese text: split by longest match over every word shape the app knows, then link each piece. */
export function analyseZh(text: string, index: ReaderIndex): Token[] {
  return splitZh(text, new Set(index.surfaces.keys())).map((piece) => {
    if (!isHanPiece(piece)) return { text: piece, kind: 'other' as const, ids: [], sure: false };
    const known = index.surfaces.get(piece);
    return known?.ids.length ? { text: piece, kind: 'word' as const, ids: known.ids, parts: known.parts, sure: true } : { text: piece, kind: 'word' as const, ids: [], parts: known?.parts, sure: false };
  });
}
