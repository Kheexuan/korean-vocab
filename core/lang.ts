// Meaning languages other than English. Each language has overlay files (data/zh/*.json) keyed by
// ids; they are applied to the loaded English data in memory. The English glosses and notes are
// kept (glossEn, noteEn) so checks that work on English words, like the quiz's synonym test, still work.
// No DOM code here.
import type { Entry, Levels } from './types';
import type { Grammar } from './grammar';

export type Lang = 'en' | 'zh';
export const LANGS: Lang[] = ['en', 'zh'];

/** One meaning: g = glosses, n = note, x = example translations in order, d = conversation lines per conversation. */
export interface SenseZh { g: string[]; n?: string; x?: string[]; d?: string[][] }
/** Keys are `w006:s1` for meanings and `w006` for an entry-level note ({ n }). */
export type VocabZh = Record<string, SenseZh | { n: string }>;

export interface LevelsZh {
  tiers: Record<string, { name?: string; goal?: string; curriculum?: string; topik?: string; milestones?: string[] }>;
  units: Record<string, { title?: string; goal?: string }>;
}

/** Per grammar point id, any of the point's text fields; arrays are merged by index. */
export type GrammarZh = Record<string, Record<string, unknown>>;

export function applyVocabOverlay(entries: Entry[], zh: VocabZh): void {
  for (const e of entries) {
    const top = zh[e.id] as { n?: string } | undefined;
    if (e.note !== undefined && top?.n) e.note = top.n;
    for (const s of e.senses) {
      const o = zh[`${e.id}:${s.id}`] as SenseZh | undefined;
      if (!s.glossEn) s.glossEn = s.gloss;
      if (o?.g?.length) s.gloss = o.g;
      if (s.note !== undefined) {
        s.noteEn ??= s.note;
        s.note = o?.n ?? '';
      }
      s.examples.forEach((x, i) => (x.en = o?.x?.[i] ?? ''));
      (s.dialogues ?? []).forEach((d, di) => d.lines.forEach((l, li) => (l.en = o?.d?.[di]?.[li] ?? '')));
    }
  }
}

export function applyLevelsOverlay(levels: Levels, zh: LevelsZh): void {
  for (const t of levels.tiers) {
    const o = zh.tiers[t.id];
    if (!o) continue;
    if (o.name) t.name = o.name;
    if (o.goal) t.goal = o.goal;
    if (o.curriculum) t.curriculum = o.curriculum;
    if (o.topik) t.topik = o.topik;
    o.milestones?.forEach((g, i) => t.milestones[i] && g && (t.milestones[i].goal = g));
  }
  for (const u of levels.units) {
    const o = zh.units[String(u.id)];
    if (o?.title) u.title = o.title;
    if (o?.goal) u.goal = o.goal;
  }
}

/** Copies `from` onto `to`: strings replace strings, arrays and objects merge by index/key; anything else is left. */
function mergeText(to: Record<string, unknown> | unknown[], from: Record<string, unknown> | unknown[]): void {
  for (const [k, v] of Object.entries(from)) {
    const cur = (to as Record<string, unknown>)[k];
    if (typeof v === 'string' && typeof cur === 'string') (to as Record<string, unknown>)[k] = v;
    else if (v && typeof v === 'object' && cur && typeof cur === 'object') mergeText(cur as Record<string, unknown>, v as Record<string, unknown>);
  }
}

export function applyGrammarOverlay(g: Grammar, zh: GrammarZh): void {
  for (const p of g.points) {
    const o = zh[p.id];
    if (o) mergeText(p as unknown as Record<string, unknown>, o);
  }
}

/** Meanings (and entry notes) still missing from the overlay. */
export function vocabCoverage(entries: Entry[], zh: VocabZh): { senses: number; missing: string[] } {
  const missing: string[] = [];
  let senses = 0;
  for (const e of entries) {
    if (e.note && !(zh[e.id] as { n?: string } | undefined)?.n) missing.push(e.id);
    for (const s of e.senses) {
      senses++;
      const o = zh[`${e.id}:${s.id}`] as SenseZh | undefined;
      if (!o?.g?.length || (s.note && !o.n)) missing.push(`${e.id}:${s.id}`);
    }
  }
  return { senses, missing };
}
