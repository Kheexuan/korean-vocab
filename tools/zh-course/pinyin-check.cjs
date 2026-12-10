#!/usr/bin/env node
// Cross-checks drafted pinyin with pinyin-pro (a dev-only library; it is a second opinion, not the
// answer: it often misreads words with two readings, like 还 hái/huán or 长 cháng/zhǎng).
// Differences already looked at go in tools/zh-course/pinyin-accepted.json as "character:reading"
// (e.g. "还:huán") or "sentence key" to accept a whole sentence.
//   node tools/zh-course/pinyin-check.cjs [firstUnit lastUnit]
const fs = require('fs');
const path = require('path');
const { pinyin } = require('pinyin-pro');
const { read, isHan, untone, align, sentences } = require('./lib.cjs');

const accepted = new Set(JSON.parse(fs.readFileSync(path.join(__dirname, 'pinyin-accepted.json'), 'utf8')));
const [lo, hi] = process.argv.slice(2).map(Number);
const vocab = read('vocab.json', { entries: [] });
const entries = vocab.entries.filter((e) => !lo || (e.unit >= lo && e.unit <= (hi || lo)));

// 一 and 不 are written with their base tone (yī, bù) and the neutral tone is often a matter of
// style, so those differences are not reported.
const loose = (c, a, b) => c === '一' || c === '不' || untone(a).tones === '' || untone(b).tones === '';
let diffs = 0;
const check = (key, text, rom) => {
  const mine = align(text, rom ?? '');
  if (!mine || accepted.has(key)) return;
  const chars = [...text].filter(isHan);
  const theirs = pinyin(text, { type: 'array', toneSandhi: false }).filter((_, i) => isHan([...text][i]));
  chars.forEach((c, i) => {
    const a = mine[i];
    const b = theirs[i] ?? '';
    if (!a || untone(a).plain.replace(/(?<!^e)r$/, '') === untone(b).plain && (untone(a).tones === untone(b).tones || loose(c, a, b))) return;
    if (untone(a).plain.replace(/(?<!^e)r$/, '') === untone(b).plain.replace('v', 'ü') && untone(a).tones === untone(b).tones) return;
    if (accepted.has(`${c}:${a}`)) return;
    diffs++;
    console.log(`${key}\t${c}\tdraft ${a}\tpinyin-pro ${b}\t${text}`);
  });
};
for (const e of entries) check(`${e.id} (word)`, e.lemma, e.rom);
for (const s of sentences(entries)) check(s.key, s.ko, s.rom);
console.log(`${diffs} differences to look at.`);
