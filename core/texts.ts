// Reader texts the learner saved to come back to. No DOM code here.

export interface SavedText {
  id: string;
  title: string;
  text: string;
  /** When it was saved or last saved again (ISO). */
  at: string;
  /** Share of its words the learner knew when saving (0–100), to show progress later. */
  knewAtSave: number;
}

export const MAX_TEXTS = 30;

/** A short title from the start of the text: its first line, cut at a word boundary near 28 characters. */
export function textTitle(text: string): string {
  const first = text.trim().split(/\n/)[0].replace(/\s+/g, ' ');
  if (first.length <= 28) return first;
  const cut = first.slice(0, 28);
  const space = cut.lastIndexOf(' ');
  return `${(space > 12 ? cut.slice(0, space) : cut).trim()}…`;
}

/**
 * Saves a text at the top of the list. Saving the same text again moves it to the top and keeps
 * its first score; the list keeps the newest MAX_TEXTS.
 */
export function saveText(list: SavedText[], text: string, knew: number, now: Date): SavedText[] {
  const clean = text.trim();
  if (!clean) return list;
  const old = list.find((t) => t.text === clean);
  const item: SavedText = old
    ? { ...old, at: now.toISOString() }
    : { id: `x${now.getTime().toString(36)}`, title: textTitle(clean), text: clean, at: now.toISOString(), knewAtSave: knew };
  return [item, ...list.filter((t) => t !== old)].slice(0, MAX_TEXTS);
}

export function removeText(list: SavedText[], id: string): SavedText[] {
  return list.filter((t) => t.id !== id);
}

export function isSaved(list: SavedText[], text: string): boolean {
  const clean = text.trim();
  return !!clean && list.some((t) => t.text === clean);
}
