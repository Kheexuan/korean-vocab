#!/usr/bin/env node
// Builds data/courses/zh/breakdown.json: every Chinese sentence split into words, each with its
// pinyin (taken from the sentence's own pinyin), meaning and entry id.
//
// Meanings come from, in order: the sentence's own word (its meaning in that sense), another word
// of the course with that spelling, then data/courses/zh/lexicon.json:
//   { "words":   { "了": [{ "r": "le", "g": "completed action (了)" }, { "r": "liǎo", "g": "finish" }],
//                  "李明": { "r": "Lǐ Míng", "g": "Li Ming (a name)" } },
//     "context": { "z012:s1:0": ["我", "们", "好"] } }   // a different split for one sentence
// When a word has several readings, the one matching the sentence's pinyin is used.
//
//   node tools/zh-course/breakdown.cjs --todo   lists words with no meaning yet (writes nothing)
//   node tools/zh-course/breakdown.cjs          writes breakdown.json (refuses while any are missing)
const { read, write, isHan, untone, align, splitZh, sentences } = require('./lib.cjs');

const todoOnly = process.argv.includes('--todo');
const vocab = read('vocab.json', { entries: [] });
const lexicon = read('lexicon.json', { words: {}, context: {} });

const byLemma = new Map();
const byForm = new Map();
for (const e of vocab.entries) {
  byLemma.set(e.lemma, [...(byLemma.get(e.lemma) ?? []), e]);
  for (const f of e.forms ?? []) byForm.set(f, [...(byForm.get(f) ?? []), e]);
}
const known = new Set([...Object.keys(lexicon.words), ...byLemma.keys(), ...byForm.keys()]);
const readings = (w) => {
  const v = lexicon.words[w];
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
  let at = 0;
  const words = [];
  for (const piece of pieces) {
    if (!isHan(piece)) continue;
    const n = [...piece].length;
    const r = syl.slice(at, at + n).join('');
    at += n;
    const own = piece === s.form || piece === s.entry.lemma || (s.entry.forms ?? []).includes(piece);
    let part;
    if (own && !s.compound) part = { f: piece, g: s.sense.gloss[0], r, id: s.entry.id };
    else {
      const alts = readings(piece);
      const fit = alts.filter((a) => sameSound(a.r, r));
      const pick = fit.find((a) => sameTones(a.r, r)) ?? fit[0] ?? (alts.length === 1 ? alts[0] : undefined);
      const course = byLemma.get(piece) ?? byForm.get(piece);
      if (pick) part = { f: piece, g: pick.g, r, ...(pick.id || course ? { id: pick.id ?? course[0].id } : {}) };
      else if (course) {
        const e = course.find((x) => sameSound(x.rom, r)) ?? course[0];
        part = { f: piece, g: e.senses[0].gloss[0], r, id: e.id };
      }
    }
    if (!part) {
      const m = missing.get(piece) ?? { n: 0, r, eg: `${s.ko} (${s.key})` };
      m.n++;
      missing.set(piece, m);
      continue;
    }
    words.push({ w: piece, p: [part] });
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
