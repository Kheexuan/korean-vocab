// Shapes of data/vocab.json and data/levels.json. Shared by the web app, tests and
// (later) a native app. No DOM code in core/.

/** Korean speech levels; 'neutral' for languages without them (Chinese). */
export type SpeechLevel = 'haeyo' | 'hapsyo' | 'banmal' | 'neutral';

export interface Example {
  /** The sentence in the language being learned (Korean or Chinese). */
  ko: string;
  /** Romanization of the sentence (pinyin in the Chinese course). */
  rom?: string;
  en: string;
  /** The exact text of the headword as it appears in `ko` (used for highlighting). */
  form: string;
  level: SpeechLevel;
  compound?: boolean;
}

/** One line of a short conversation between two people (A and B). */
export interface DialogueLine {
  s: 'A' | 'B';
  ko: string;
  rom?: string;
  en: string;
}

/** A short real-life exchange (2–4 lines) that uses the word naturally. Harder than the basic examples. */
export interface Dialogue {
  lines: DialogueLine[];
  /** The exact text of the word as it appears in one of the lines (used for highlighting). */
  form: string;
  level: SpeechLevel;
}

export interface Sense {
  id: string;
  gloss: string[];
  /** The English glosses, kept when another meaning language replaces `gloss`. */
  glossEn?: string[];
  note?: string;
  noteEn?: string;
  /** Basic one-sentence examples. */
  examples: Example[];
  /** Conversation examples, shown under the basic examples. */
  dialogues?: Dialogue[];
}

/** The dialogue line that contains the word, as an Example (for quizzes and highlighting). */
export function dialogueExample(d: Dialogue): Example {
  const line = d.lines.find((l) => l.ko.includes(d.form)) ?? d.lines[0];
  return { ko: line.ko, en: line.en, form: d.form, level: d.level, ...(line.rom ? { rom: line.rom } : {}) };
}

export interface Entry {
  id: string;
  order: number;
  unit: number;
  tier: string;
  lemma: string;
  homograph?: number;
  pos: string;
  rom: string;
  pron?: string;
  hanja?: string;
  note?: string;
  forms?: string[];
  senses: Sense[];
  related?: string[];
  review: 'draft' | 'approved' | 'rejected';
}

export interface Vocab {
  meta: Record<string, unknown> & { version: string };
  entries: Entry[];
}

export interface Milestone {
  words: number;
  goal: string;
}

export interface Tier {
  id: string;
  name: string;
  curriculum: string;
  targetWords: number;
  topik: string;
  goal: string;
  milestones: Milestone[];
}

export interface Unit {
  id: number;
  tier: string;
  title: string;
  goal: string;
}

export interface Levels {
  tiers: Tier[];
  units: Unit[];
}

/** One quiz card = one meaning of one word, so 배 'pear' and 배 'boat' are never mixed. */
export interface CardRef {
  key: string;
  entry: Entry;
  sense: Sense;
}

export const cardKey = (entryId: string, senseId: string) => `${entryId}:${senseId}`;

export function allCards(entries: Entry[]): CardRef[] {
  return [...entries]
    .sort((a, b) => a.order - b.order)
    .flatMap((entry) => entry.senses.map((sense) => ({ key: cardKey(entry.id, sense.id), entry, sense })));
}
