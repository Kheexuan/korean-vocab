#!/usr/bin/env node
// Exports every Korean sentence's word-by-word breakdown for a context review, in chunks.
//   node tools/gloss-export.cjs <outDir> [chunks=48]
// One line per sentence: key TAB Korean TAB English TAB word: part=gloss + part=gloss | word: …
// Parts marked * are grammar parts (endings, particles, grammar-note words): leave their glosses alone.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const vocab = JSON.parse(fs.readFileSync(path.join(root, 'data/vocab.json'), 'utf8'));
const bd = JSON.parse(fs.readFileSync(path.join(root, 'data/breakdown.json'), 'utf8'));
const { locked } = require('./gloss-lib.cjs');

const [outDir, n = '48'] = process.argv.slice(2);
if (!outDir) {
  console.error('usage: gloss-export.cjs <outDir> [chunks]');
  process.exit(1);
}
const rows = [];
for (const e of vocab.entries)
  for (const s of e.senses) {
    const list = s.examples.map((x, i) => [`${e.id}:${s.id}:${i}`, x]);
    (s.dialogues ?? []).forEach((d, di) => d.lines.forEach((l, li) => list.push([`${e.id}:${s.id}:d${di}:${li}`, l])));
    for (const [key, x] of list) {
      const words = bd[key];
      if (!words) continue;
      const parts = words.map((w) => `${w.w}: ` + w.p.map((p) => `${locked(p.f, p.g) ? '*' : ''}${p.f}=${p.g}`).join(' + ')).join(' | ');
      rows.push({ entry: e.id, line: [key, x.ko, x.en, parts].join('\t') });
    }
  }
const size = Math.ceil(rows.length / Number(n));
fs.mkdirSync(outDir, { recursive: true });
let chunk = 0;
let buf = [];
let last = '';
const flush = () => fs.writeFileSync(path.join(outDir, `ko-${String(++chunk).padStart(2, '0')}.tsv`), buf.join('\n') + '\n');
for (const r of rows) {
  if (buf.length >= size && r.entry !== last) {
    flush();
    buf = [];
  }
  buf.push(r.line);
  last = r.entry;
}
if (buf.length) flush();
console.log(`${rows.length} sentences in ${chunk} chunks → ${outDir}`);
