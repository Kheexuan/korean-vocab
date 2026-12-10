// Chinese course helpers for typed answers: characters, or pinyin with tone marks, tone numbers
// (ni3hao3) or no tones at all. Pinyin is compared as its letters plus the order of its tones,
// so no syllable splitting is needed (péngyou = peng2you; the neutral tone carries no number).

const MARKS: Record<string, [string, number]> = {};
for (const [base, row] of Object.entries({ a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' }))
  [...row].forEach((ch, i) => (MARKS[ch] = [base, i + 1]));

const HAN = /\p{Script=Han}/u;

/** Only the Chinese characters of a text (drops spaces, punctuation, Latin letters, digits). */
export function normaliseHan(text: string): string {
  return [...text.normalize('NFC')].filter((c) => HAN.test(c)).join('');
}

export const hasHan = (text: string) => HAN.test(text);

/** Pinyin as plain letters and its tones in order: nǐ hǎo and ni3hao3 → { letters: 'nihao', tones: '33' }. ü, v and u: all u. */
export function pinyinKey(text: string): { letters: string; tones: string } {
  let letters = '';
  let tones = '';
  for (const ch of text.normalize('NFC').toLowerCase()) {
    const m = MARKS[ch];
    if (m) {
      letters += m[0];
      tones += m[1];
    } else if (/[1-4]/.test(ch)) tones += ch;
    else if (/[a-zü]/.test(ch)) letters += ch;
  }
  return { letters: letters.replace(/[üv]/g, 'u'), tones };
}

/** Pinyin without tones, for "could sound the same" checks: péngyou → pengyou. */
export const pinyinPlain = (text: string) => pinyinKey(text).letters;

/**
 * A typed answer for a Chinese word: the characters (or one of the word's other forms) or its
 * pinyin are right; pinyin with no tones is 'toneless' (counted right, the toned pinyin is shown).
 */
export function checkTypedZh(typed: string, entry: { lemma: string; rom: string; forms?: string[] }): 'right' | 'toneless' | 'wrong' {
  const han = normaliseHan(typed);
  if (han) return [entry.lemma, ...(entry.forms ?? [])].some((f) => normaliseHan(f) === han) ? 'right' : 'wrong';
  const t = pinyinKey(typed);
  const w = pinyinKey(entry.rom);
  if (!t.letters || t.letters !== w.letters) return 'wrong';
  if (!t.tones) return 'toneless';
  return t.tones === w.tones ? 'right' : 'wrong';
}
