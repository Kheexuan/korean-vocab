// Shared helpers for the Chinese course tools (data/courses/zh/).
const fs = require('fs');
const path = require('path');

// ZH_COURSE_DIR: a scratch folder to try a draft without touching the real data.
const DIR = process.env.ZH_COURSE_DIR || path.join(__dirname, '../../data/courses/zh');
const file = (name) => path.join(DIR, name);
const read = (name, fallback) => (fs.existsSync(file(name)) ? JSON.parse(fs.readFileSync(file(name), 'utf8')) : fallback);
const write = (name, data) => {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(file(name), JSON.stringify(data, null, 1) + '\n');
};

const HAN = /\p{Script=Han}/u;
const isHan = (c) => HAN.test(c);

// ---- pinyin ----
const MARKS = {};
for (const [base, row] of Object.entries({ a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' })) [...row].forEach((ch, i) => (MARKS[ch] = [base, i + 1]));

/** Strips tone marks: { plain: 'nihao', tones: '33' } (ü kept as ü). */
function untone(text) {
  let plain = '';
  let tones = '';
  for (const ch of text.normalize('NFC').toLowerCase()) {
    if (MARKS[ch]) {
      plain += MARKS[ch][0];
      tones += MARKS[ch][1];
    } else plain += ch;
  }
  return { plain, tones };
}

const INITIALS = ['zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w'];
const FINALS = ['iang', 'iong', 'uang', 'ueng', 'ang', 'eng', 'ing', 'ong', 'iao', 'ian', 'uai', 'uan', 'üan', 'ai', 'ei', 'ao', 'ou', 'an', 'en', 'ia', 'ie', 'iu', 'in', 'ua', 'uo', 'ui', 'un', 'üe', 'ue', 'ün', 'a', 'o', 'e', 'i', 'u', 'ü', 'ê'];

/**
 * Splits pinyin into syllables, longest match first. Spaces, apostrophes, hyphens and punctuation
 * separate words. Erhua r (nǎr, wánr) stays on its syllable. Returns the original spelling of each.
 */
function syllables(text) {
  const out = [];
  for (const word of text.split(/[^A-Za-zÀ-ɏüǛ-ͯ]+/u).filter(Boolean)) {
    const { plain } = untone(word);
    const orig = [...word.normalize('NFC')];
    let i = 0;
    while (i < plain.length) {
      let best = 0;
      if (plain.startsWith('er', i) && !/[aeiouü]/.test(plain[i + 2] ?? '') && !(plain[i + 2] === 'n' || plain[i + 2] === 'g')) best = 2;
      for (const ini of ['', ...INITIALS]) {
        if (ini && !plain.startsWith(ini, i)) continue;
        for (const fin of FINALS) {
          if (!plain.startsWith(fin, i + ini.length)) continue;
          let len = ini.length + fin.length;
          // A following vowel means the n/ng belongs to the next syllable (xīān is written xī'ān).
          const next = plain[i + len];
          if (/[ng]$/.test(fin) && next && /[aeiouü]/.test(next)) continue;
          if (plain[i + len] === 'r' && !/[aeiouü]/.test(plain[i + len + 1] ?? '')) len++; // erhua
          if (len > best) best = len;
        }
      }
      if (!best) throw new Error(`Not pinyin: "${word}" in "${text}"`);
      out.push(orig.slice(i, i + best).join('').toLowerCase());
      i += best;
    }
  }
  return out;
}

/**
 * Lines up a sentence's characters with its pinyin: one syllable per character, except an erhua
 * 儿 after a syllable ending in r, which gets ''. Returns null when the counts do not match.
 */
function align(text, rom) {
  const chars = [...text].filter(isHan);
  let syl;
  try {
    syl = syllables(rom);
  } catch {
    return null;
  }
  const out = [];
  let j = 0;
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] === '儿' && i > 0 && out[i - 1] && /r$/.test(untone(out[i - 1]).plain) && untone(out[i - 1]).plain !== 'er') {
      out.push('');
      continue;
    }
    if (j >= syl.length) return null;
    out.push(syl[j++]);
  }
  return j === syl.length ? out : null;
}

// ---- splitting (copy of core/zhsplit.ts) ----
function splitZh(text, words, maxLen = 6) {
  const chars = [...text];
  const out = [];
  let i = 0;
  while (i < chars.length) {
    if (!isHan(chars[i])) {
      let j = i;
      while (j < chars.length && !isHan(chars[j])) j++;
      out.push(chars.slice(i, j).join(''));
      i = j;
      continue;
    }
    let len = Math.min(maxLen, chars.length - i);
    for (; len > 1; len--) {
      const piece = chars.slice(i, i + len);
      if (piece.every(isHan) && words.has(piece.join(''))) break;
    }
    out.push(chars.slice(i, i + len).join(''));
    i += len;
  }
  return out;
}

/** Every sentence of the course: key → { ko, rom, entry, sense, kind }. Keys match the app's. */
function sentences(entries) {
  const out = [];
  for (const e of entries)
    for (const s of e.senses) {
      s.examples.forEach((x, i) => out.push({ key: `${e.id}:${s.id}:${i}`, ko: x.ko, rom: x.rom, en: x.en, form: x.form, compound: x.compound, entry: e, sense: s }));
      (s.dialogues ?? []).forEach((d, di) =>
        d.lines.forEach((l, li) => out.push({ key: `${e.id}:${s.id}:d${di}:${li}`, ko: l.ko, rom: l.rom, en: l.en, form: d.form, line: true, entry: e, sense: s })),
      );
    }
  return out;
}

module.exports = { DIR, read, write, isHan, untone, syllables, align, splitZh, sentences };
