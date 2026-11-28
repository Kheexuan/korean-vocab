// Picks the "word right now". The Scriptable widget (scriptable/VocabWidget.js) uses the
// same formula: every 3-minute slot of the day has its own word, so each widget refresh
// shows a new word.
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

export const SLOT_MINUTES = 3;

/** Local date, hour and 3-minute slot, e.g. "2026-11-28T14:05" (= 14:15–14:17). */
export function slotKey(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T${p(date.getHours())}:${p(Math.floor(date.getMinutes() / SLOT_MINUTES))}`;
}

export function pickWord(entries: Entry[], date: Date): Entry {
  if (entries.length === 0) throw new Error('no entries');
  const sorted = [...entries].sort((a, b) => a.order - b.order);
  return sorted[hashString(slotKey(date)) % sorted.length];
}
