#!/usr/bin/env node
// Checks the Chinese course data (data/courses/zh/). Exits 1 when there are errors.
const { read, align, sentences } = require('./lib.cjs');

const vocab = read('vocab.json', { entries: [] });
const levels = read('levels.json', { tiers: [], units: [] });
const breakdown = read('breakdown.json', null);
const errors = [];
const warns = [];
const err = (m) => errors.push(m);

const all = JSON.stringify({ vocab, levels });
const hangul = all.match(/[ㄱ-ㆎ가-힣]/g);
if (hangul) err(`Hangul in the Chinese course: ${[...new Set(hangul)].join('')}`);

const units = new Set(levels.units.map((u) => u.id));
for (const e of vocab.entries) {
  const at = `${e.id} ${e.lemma}`;
  if (!units.has(e.unit)) err(`${at}: unit ${e.unit} missing from levels.json`);
  if (!e.rom) err(`${at}: no pinyin`);
  else if (!align(e.lemma.replace(/…|\.\.\./g, ''), e.rom)) err(`${at}: pinyin "${e.rom}" does not match the characters`);
  if (!e.senses.length) err(`${at}: no meanings`);
  for (const s of e.senses) {
    if (!s.gloss.length || s.gloss.some((g) => !g.trim())) err(`${at} ${s.id}: empty meaning`);
    if (s.examples.length !== 2) err(`${at} ${s.id}: ${s.examples.length} examples (want 2)`);
    if ((s.dialogues ?? []).length !== 1) err(`${at} ${s.id}: ${(s.dialogues ?? []).length} conversations (want 1)`);
    for (const d of s.dialogues ?? []) {
      if (d.lines.length < 2 || d.lines.length > 4) err(`${at} ${s.id}: conversation has ${d.lines.length} lines`);
      d.lines.forEach((l, i) => l.s !== (i % 2 ? 'B' : 'A') && err(`${at} ${s.id}: speakers must alternate A, B`));
      if (!d.lines.some((l) => l.ko.includes(d.form))) err(`${at} ${s.id}: conversation form "${d.form}" is not in any line`);
    }
  }
}

const seen = new Map();
for (const s of sentences(vocab.entries)) {
  const at = `${s.key} ${s.ko}`;
  if (!s.rom) err(`${at}: no pinyin`);
  else if (!align(s.ko, s.rom)) err(`${at}: pinyin does not line up: ${s.rom}`);
  if (!s.en?.trim()) err(`${at}: no English`);
  if (!s.line && !s.ko.includes(s.form)) err(`${at}: form "${s.form}" is not in the sentence`);
  if (/[a-zA-Z]/.test(s.ko)) warns.push(`${at}: Latin letters in the Chinese`);
  if (/\b(he|she|him|her|his|hers)\b/i.test(s.en ?? '') && !/[他她]/.test(s.ko)) err(`${at}: English says he/she but the Chinese does not (${s.en})`);
  if (/[“”‘’]/.test(s.en ?? '')) err(`${at}: curly quotes in English (use straight ones)`);
  const prev = seen.get(s.ko);
  if (prev) warns.push(`${at}: same sentence as ${prev}`);
  else seen.set(s.ko, s.key);
  // Each example sentence links to its own word in the breakdown.
  if (breakdown && !s.line && !s.compound) {
    const words = breakdown[s.key];
    if (!words) err(`${at}: no breakdown (run breakdown.cjs)`);
    else if (!words.some((w) => w.p.some((p) => p.id === s.entry.id))) err(`${at}: breakdown does not link to ${s.entry.lemma} (add a context split, or mark the example compound)`);
  }
}

for (const w of warns) console.log('WARN  ' + w);
for (const e of errors) console.log('ERROR ' + e);
const n = sentences(vocab.entries).length;
console.log(`Chinese course: ${vocab.entries.length} words, ${n} sentences, ${errors.length} errors, ${warns.length} warnings.`);
process.exit(errors.length ? 1 : 0);
