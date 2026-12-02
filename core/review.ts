// Native-speaker review: a Korean speaker checks each word's sentences on their own phone and
// sends back an exported file; tools/apply-review.cjs then marks approved words and lists flagged
// sentences for fixing. No DOM code here.
import type { Entry } from './types';

/** One sentence to check: an example or a conversation line, with its breakdown-style key. */
export interface ReviewSentence { key: string; ko: string; en: string }

/** What the reviewer decided for one word. `flagged` holds sentence keys; empty means all natural. */
export interface ReviewVerdict { ok: boolean; flagged: string[]; note?: string; at: string }

export type Reviews = Record<string, ReviewVerdict>;

/** Every sentence of an entry in reading order: each meaning's examples, then its conversation lines. */
export function reviewSentences(e: Entry): ReviewSentence[] {
  const out: ReviewSentence[] = [];
  for (const s of e.senses) {
    s.examples.forEach((x, i) => out.push({ key: `${e.id}:${s.id}:${i}`, ko: x.ko, en: x.en }));
    s.dialogues?.forEach((d, di) => d.lines.forEach((l, li) => out.push({ key: `${e.id}:${s.id}:d${di}:${li}`, ko: l.ko, en: l.en })));
  }
  return out;
}

/** The next word to check, in word-list order: not approved yet, not reviewed and not skipped. */
export function nextToReview(entries: Entry[], reviews: Reviews, skipped: Set<string> = new Set()): Entry | undefined {
  return entries.find((e) => e.review !== 'approved' && !reviews[e.id] && !skipped.has(e.id));
}

export interface ReviewExport {
  kind: 'korean-vocab-review';
  version: 1;
  exportedAt: string;
  approved: string[];
  flagged: { id: string; lemma: string; note?: string; sentences: ReviewSentence[] }[];
}

/** The file the reviewer sends back. Flagged sentences carry their text, so a later edit can't hide them. */
export function exportReview(entries: Entry[], reviews: Reviews, now: Date): ReviewExport {
  const byId = new Map(entries.map((e) => [e.id, e]));
  const approved: string[] = [];
  const flagged: ReviewExport['flagged'] = [];
  for (const [id, v] of Object.entries(reviews)) {
    const e = byId.get(id);
    if (!e) continue;
    if (v.ok) approved.push(id);
    else {
      const all = new Map(reviewSentences(e).map((s) => [s.key, s]));
      flagged.push({ id, lemma: e.lemma, ...(v.note ? { note: v.note } : {}), sentences: v.flagged.map((k) => all.get(k)).filter((s): s is ReviewSentence => !!s) });
    }
  }
  return { kind: 'korean-vocab-review', version: 1, exportedAt: now.toISOString(), approved, flagged };
}
