// Shapes of data/vocab.json and data/levels.json. Shared by the web app, tests and
// (later) a native app. No DOM code in core/.

export type SpeechLevel = 'haeyo' | 'hapsyo' | 'banmal';

export interface Example {
  ko: string;
  en: string;
  /** The exact text of the headword as it appears in `ko` (used for highlighting). */
  form: string;
  level: SpeechLevel;
  compound?: boolean;
}

export interface Sense {
  id: string;
  gloss: string[];
  note?: string;
  examples: Example[];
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
