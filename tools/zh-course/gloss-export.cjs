#!/usr/bin/env node
// Exports every sentence's word-by-word breakdown for a context review, in chunks.
//   node tools/zh-course/gloss-export.cjs <outDir> [chunks=10]
// Each chunk is one line per sentence: key \t Chinese \t English \t word=gloss | word=gloss …
// Words that already have a context gloss show it after "=".
const fs = require('fs');
const path = require('path');
const { read, sentences } = require('./lib.cjs');

const [outDir, n = '10'] = process.argv.slice(2);
if (!outDir) {
  console.error('usage: gloss-export.cjs <outDir> [chunks]');
  process.exit(1);
}
const vocab = read('vocab.json', { entries: [] });
const bd = read('breakdown.json', {});
const all = sentences(vocab.entries).filter((s) => bd[s.key]);
const lines = all.map((s) => [s.key, s.ko, s.en, bd[s.key].map((w) => `${w.w}=${w.p[0].g}`).join(' | ')].join('\t'));
// Split on entry boundaries so one word's sentences stay together.
const size = Math.ceil(lines.length / Number(n));
fs.mkdirSync(outDir, { recursive: true });
let chunk = 0;
let buf = [];
let last = '';
for (const [i, line] of lines.entries()) {
  const entry = all[i].entry.id;
  if (buf.length >= size && entry !== last) {
    fs.writeFileSync(path.join(outDir, `chunk-${String(++chunk).padStart(2, '0')}.tsv`), buf.join('\n') + '\n');
    buf = [];
  }
  buf.push(line);
  last = entry;
}
if (buf.length) fs.writeFileSync(path.join(outDir, `chunk-${String(++chunk).padStart(2, '0')}.tsv`), buf.join('\n') + '\n');
console.log(`${lines.length} sentences in ${chunk} chunks → ${outDir}`);
