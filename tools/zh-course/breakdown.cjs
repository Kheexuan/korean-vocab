#!/usr/bin/env node
// Builds data/courses/zh/breakdown.json: every Chinese sentence split into words, each with its
// pinyin (taken from the sentence's own pinyin), meaning and entry id.
//
// Meanings come from, in order: the sentence's own word (its meaning in that sense), another word
// of the course with that spelling, then data/courses/zh/lexicon.json:
//   { "words":   { "了": [{ "r": "le", "g": "completed action (了)" }, { "r": "liǎo", "g": "finish" }],
//                  "李明": { "r": "Lǐ Míng", "g": "Li Ming (a name)" } },
//     "context": { "z012:s1:0": ["我", "们", "好"] },     // a different split for one sentence
//     "glosses": { "z012:s1:0": { "我们": "our", "是#2": "…" } } }
// "glosses" gives a word its meaning in that one sentence (我们 before a noun is "our", not "we"), so the
// meanings read in order still make the sentence. "word#2" is the word's second appearance.
// When a word has several readings, the one matching the sentence's pinyin is used.
//
//   node tools/zh-course/breakdown.cjs --todo   lists words with no meaning yet (writes nothing)
//   node tools/zh-course/breakdown.cjs          writes breakdown.json (refuses while any are missing)
const { read, write, isHan, untone, align, splitZh, sentences } = require('./lib.cjs');

const todoOnly = process.argv.includes('--todo');
const vocab = read('vocab.json', { entries: [] });
const lexicon = read('lexicon.json', { words: {}, context: {}, glosses: {} });
lexicon.glosses ??= {};
// "splitWords": readings for words that are only used where a "context" split asks for them (不是 "no" as an
// answer, but 不 + 是 in 这不是我的书), so they never change how other sentences are split.
lexicon.splitWords ??= {};

const byLemma = new Map();
const byForm = new Map();
for (const e of vocab.entries) {
  byLemma.set(e.lemma, [...(byLemma.get(e.lemma) ?? []), e]);
  for (const f of e.forms ?? []) byForm.set(f, [...(byForm.get(f) ?? []), e]);
}
const known = new Set([...Object.keys(lexicon.words), ...byLemma.keys(), ...byForm.keys()]);
const readings = (w) => {
  const v = lexicon.words[w] ?? lexicon.splitWords[w];
  return v ? (Array.isArray(v) ? v : [v]) : [];
};
const sameSound = (a, b) => untone(a.replace(/\s/g, '')).plain === untone(b.replace(/\s/g, '')).plain;
const sameTones = (a, b) => untone(a.replace(/\s/g, '')).tones === untone(b.replace(/\s/g, '')).tones;

const missing = new Map();
const problems = [];
const out = {};
for (const s of sentences(vocab.entries)) {
  const syl = align(s.ko, s.rom ?? '');
  if (!syl) {
    problems.push(`${s.key}: pinyin does not line up with the characters: ${s.ko} | ${s.rom}`);
    continue;
  }
  const pieces = lexicon.context[s.key] ?? splitZh(s.ko, known);
  // An override lists only the Chinese words, in order.
  if (lexicon.context[s.key] && pieces.join('') !== [...s.ko].filter(isHan).join('')) problems.push(`${s.key}: context split does not spell the sentence`);
  // An erhua 儿 (read as r on the syllable before it) joins the word before it: 点 + 儿 → 点儿.
  const joined = [];
  let k = 0;
  for (const piece of pieces) {
    const n = isHan(piece) ? [...piece].length : 0;
    if (piece === '儿' && syl[k] === '' && joined.length && isHan(joined[joined.length - 1])) joined[joined.length - 1] += '儿';
    else joined.push(piece);
    k += n;
  }
  let at = 0;
  const words = [];
  for (const whole of joined) {
    if (!isHan(whole)) continue;
    const n = [...whole].length;
    const r = syl.slice(at, at + n).join('');
    at += n;
    // A word with erhua is looked up as itself first, then without the 儿.
    const known1 = (w) => readings(w).length || byLemma.has(w) || byForm.has(w) || w === s.form || w === s.entry.lemma;
    const piece = whole.length > 1 && whole.endsWith('儿') && !known1(whole) ? whole.slice(0, -1) : whole;
    const rm = piece !== whole ? r.replace(/r$/, '') : r;
    const own = piece === s.form || piece === s.entry.lemma || (s.entry.forms ?? []).includes(piece);
    // The word's own spelling of its pinyin (capitals for names, spaces) when it is the same reading.
    const nice = (written) => (sameSound(written, rm) && sameTones(written, rm) ? written.replace(/\s+/g, ' ') + (piece !== whole ? 'r' : '') : r);
    let part;
    if (own && !s.compound) part = { f: whole, g: s.sense.gloss[0], r: piece === s.entry.lemma ? nice(s.entry.rom) : r, id: s.entry.id };
    else {
      const alts = readings(piece);
      const fit = alts.filter((a) => sameSound(a.r, rm));
      const pick = fit.find((a) => sameTones(a.r, rm)) ?? fit[0] ?? (alts.length === 1 ? alts[0] : undefined);
      const course = byLemma.get(piece) ?? byForm.get(piece);
      if (pick) part = { f: whole, g: pick.g, r: nice(pick.r), ...(pick.id || course ? { id: pick.id ?? course[0].id } : {}) };
      else if (course) {
        const e = course.find((x) => sameSound(x.rom, rm)) ?? course[0];
        part = { f: whole, g: e.senses[0].gloss[0], r: nice(e.rom), id: e.id };
      }
    }
    if (!part) {
      const m = missing.get(piece) ?? { n: 0, r, eg: `${s.ko} (${s.key})` };
      m.n++;
      missing.set(piece, m);
      continue;
    }
    words.push({ w: whole, p: [part] });
  }
  const over = lexicon.glosses[s.key];
  if (over) {
    const seen = new Map();
    const used = new Set();
    for (const x of words) {
      const n = (seen.get(x.w) ?? 0) + 1;
      seen.set(x.w, n);
      const k = n === 1 && over[x.w] !== undefined ? x.w : `${x.w}#${n}`;
      if (over[k] !== undefined) {
        x.p[0].g = over[k];
        used.add(k);
      }
    }
    for (const k of Object.keys(over)) if (!used.has(k)) problems.push(`${s.key}: gloss for "${k}" matches no word in ${s.ko}`);
  }
  out[s.key] = words;
}

if (missing.size) {
  console.log('Words with no meaning yet (add them to lexicon.json "words"):');
  for (const [w, m] of [...missing].sort((a, b) => b[1].n - a[1].n)) console.log(`${w}\t${m.r}\t×${m.n}\t${m.eg}`);
}
for (const p of problems) console.log('PROBLEM ' + p);
console.log(`${missing.size} words missing, ${problems.length} problems.`);
if (todoOnly) process.exit(0);
if (missing.size || problems.length) {
  console.log('breakdown.json not written.');
  process.exit(1);
}
write('breakdown.json', out);
console.log(`Wrote breakdown.json: ${Object.keys(out).length} sentences.`);
