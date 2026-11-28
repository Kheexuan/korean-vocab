// Picks the "word of the hour". The Scriptable widget (scriptable/VocabWidget.js) uses
// the same formula, so the app's home screen shows the same word as the widget.
import type { Entry } from './types';

/** FNV-1a 32-bit hash. Keep in sync with hashString() in scriptable/VocabWidget.js. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Local date and hour, e.g. "2026-11-28T14". */
export function hourKey(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T${p(date.getHours())}`;
}

export function pickWord(entries: Entry[], date: Date): Entry {
  if (entries.length === 0) throw new Error('no entries');
  const sorted = [...entries].sort((a, b) => a.order - b.order);
  return sorted[hashString(hourKey(date)) % sorted.length];
}
