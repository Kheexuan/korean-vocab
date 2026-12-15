#!/usr/bin/env node
// Merges a context review (from gloss-export.cjs chunks) into the course.
//   node tools/zh-course/gloss-merge.cjs review.json [more.json …]
// review.json: {
//   "glosses": { "<key>": { "我们": "our", "是#2": "is" } },   → lexicon.json "glosses"
//   "context": { "<key>": ["最多", "给", …] },                 → lexicon.json "context" (Chinese words only)
//   "words":   { "最多": { "r": "zuìduō", "g": "at most" } },  → lexicon.json "splitWords" (used only by "context" splits)
//   "en":      { "<key>": "New English translation." },       → vocab.json
//   "flags":   { "<key>": "note" }                             → printed only
// }
// Then run node tools/zh-course/breakdown.cjs.
const { read, write, sentences } = require('./lib.cjs');

const files = process.argv.slice(2);
if (!files.length) {
  console.error('usage: gloss-merge.cjs review.json …');
  process.exit(1);
}
const vocab = read('vocab.json', { entries: [] });
const lexicon = read('lexicon.json', { words: {}, context: {}, glosses: {} });
lexicon.glosses ??= {};
lexicon.splitWords ??= {};
const byKey = new Map(sentences(vocab.entries).map((s) => [s.key, s]));
// sentences() copies the text; find the original object to change its English.
const target = (key) => {
  const [id, sid, a, b] = key.split(':');
  const sense = vocab.entries.find((e) => e.id === id)?.senses.find((s) => s.id === sid);
  if (!sense) return undefined;
  return b === undefined ? sense.examples[Number(a)] : sense.dialogues?.[Number(a.slice(1))]?.lines[Number(b)];
};
const n = { glosses: 0, context: 0, words: 0, en: 0, flags: 0, unknown: 0 };
for (const f of files) {
  const r = JSON.parse(require('fs').readFileSync(f, 'utf8'));
  for (const [key, g] of Object.entries(r.glosses ?? {})) {
    if (!byKey.has(key)) { n.unknown++; console.log(`unknown key ${key} (${f})`); continue; }
    if (!Object.keys(g).length) continue;
    lexicon.glosses[key] = { ...(lexicon.glosses[key] ?? {}), ...g };
    n.glosses++;
  }
  for (const [key, split] of Object.entries(r.context ?? {})) {
    if (!byKey.has(key)) { n.unknown++; console.log(`unknown key ${key} (${f})`); continue; }
    lexicon.context[key] = split;
    n.context++;
  }
  for (const [w, v] of Object.entries(r.words ?? {})) {
    if (lexicon.words[w] || lexicon.splitWords[w]) continue;
    lexicon.splitWords[w] = v;
    n.words++;
  }
  for (const [key, en] of Object.entries(r.en ?? {})) {
    const t = target(key);
    if (!t) { n.unknown++; console.log(`unknown key ${key} (${f})`); continue; }
    t.en = en;
    n.en++;
  }
  for (const [key, note] of Object.entries(r.flags ?? {})) {
    n.flags++;
    console.log(`FLAG ${key} ${byKey.get(key)?.ko ?? ''}: ${note}`);
  }
}
write('lexicon.json', lexicon);
write('vocab.json', vocab);
console.log(n);
