#!/usr/bin/env node
// Adds a drafted batch of Chinese words to data/courses/zh/{vocab,levels}.json. Re-runnable: a word
// already in the course (same lemma and same first meaning) keeps its id and is replaced.
//
// Draft (JSON):
// { "tier": "hsk1",
//   "units": [{ "id": 1, "title": "Hello and goodbye", "goal": "Greet people…" }],
//   "entries": [{ "unit": 1, "lemma": "你好", "pos": "expression", "rom": "nǐ hǎo", "forms": ["您好"],
//       "note": "…", "related": ["再见"],
//       "senses": [{ "gloss": ["hello", "hi"], "note": "…",
//         "examples": [{ "ko": "你好，我叫李明。", "rom": "Nǐ hǎo, wǒ jiào Lǐ Míng.", "en": "Hello, my name is Li Ming.", "form": "你好" }],
//         "dialogues": [{ "form": "你好", "lines": [{ "s": "A", "ko": "…", "rom": "…", "en": "…" }] }] }] }] }
// `related` lists lemmas; they become ids when those words are in the course.
const fs = require('fs');
const { read, write } = require('./lib.cjs');

const TIERS = {
  hsk1: {
    id: 'hsk1',
    name: 'HSK 1',
    curriculum: 'HSK 3.0 (2021) level 1',
    targetWords: 497,
    topik: 'HSK 3.0',
    goal: 'Greet people, talk about yourself, your family and your day, numbers, time and money, and simple shopping and eating out.',
    milestones: [
      { words: 100, goal: 'Greet people, say who you are, and ask simple questions.' },
      { words: 250, goal: 'Numbers, time, dates and prices.' },
      { words: 497, goal: 'Everything in HSK 1: short everyday conversations.' },
    ],
  },
  // Word targets count from the start of the course, like the Korean tiers.
  hsk2: {
    id: 'hsk2',
    name: 'HSK 2',
    curriculum: 'HSK 3.0 (2021) level 2',
    targetWords: 1244,
    topik: 'HSK 3.0',
    goal: 'Talk about your plans, health, weather, travel, work and study, give reasons and compare things, in short connected sentences.',
    milestones: [
      { words: 750, goal: 'Weather, health, travel and everyday plans.' },
      { words: 1000, goal: 'Give reasons, compare things and say how often.' },
      { words: 1244, goal: 'Everything in HSK 2: simple conversations on familiar topics.' },
    ],
  },
  hsk3: {
    id: 'hsk3',
    name: 'HSK 3',
    curriculum: 'HSK 3.0 (2021) level 3',
    targetWords: 2193,
    topik: 'HSK 3.0',
    goal: 'Handle everyday life, work and study in China: explain, describe, tell short stories and give opinions.',
    milestones: [
      { words: 1500, goal: 'Describe people, places and events in more detail.' },
      { words: 1850, goal: 'Explain plans, problems and opinions at work and school.' },
      { words: 2193, goal: 'Everything in HSK 3: connected conversations about daily life.' },
    ],
  },
};

const draftPath = process.argv[2];
if (!draftPath) throw new Error('usage: node tools/zh-course/add-batch.cjs <draft.json>');
const draft = JSON.parse(fs.readFileSync(draftPath, 'utf8'));
const tier = draft.tier ?? 'hsk1';

const vocab = read('vocab.json', { meta: { version: 'zh-0.1', language: 'zh-CN' }, entries: [] });
const levels = read('levels.json', { tiers: [], units: [] });
if (!levels.tiers.some((t) => t.id === tier)) levels.tiers.push(TIERS[tier]);

for (const u of draft.units ?? []) {
  const unit = { id: u.id, tier, title: u.title, goal: u.goal };
  const i = levels.units.findIndex((x) => x.id === u.id);
  if (i >= 0) levels.units[i] = unit;
  else levels.units.push(unit);
}
levels.units.sort((a, b) => a.id - b.id);

const num = (id) => Number(id.slice(1));
let next = Math.max(0, ...vocab.entries.map((e) => num(e.id))) + 1;
const sameWord = (e, d) => e.lemma === d.lemma && e.senses[0]?.gloss[0] === d.senses[0]?.gloss[0];

for (const d of draft.entries) {
  if (!levels.units.some((u) => u.id === d.unit)) throw new Error(`${d.lemma}: unit ${d.unit} is not in levels.json or the draft`);
  const old = vocab.entries.find((e) => sameWord(e, d));
  const id = old ? old.id : `z${String(next++).padStart(3, '0')}`;
  const entry = {
    id,
    order: num(id),
    unit: d.unit,
    tier,
    lemma: d.lemma,
    pos: d.pos,
    rom: d.rom,
    ...(d.note ? { note: d.note } : {}),
    ...(d.forms?.length ? { forms: d.forms } : {}),
    senses: d.senses.map((s, i) => ({
      id: `s${i + 1}`,
      gloss: s.gloss,
      ...(s.note ? { note: s.note } : {}),
      examples: s.examples.map((x) => ({ ko: x.ko, rom: x.rom, en: x.en, form: x.form, level: 'neutral', ...(x.compound ? { compound: true } : {}) })),
      dialogues: (s.dialogues ?? []).map((g) => ({ lines: g.lines.map((l) => ({ s: l.s, ko: l.ko, rom: l.rom, en: l.en })), form: g.form, level: 'neutral' })),
    })),
    ...(d.related?.length ? { relatedLemmas: d.related } : {}),
    review: 'draft',
  };
  if (old) vocab.entries[vocab.entries.indexOf(old)] = entry;
  else vocab.entries.push(entry);
}

// Homograph numbers for words spelled the same; related lemmas → ids.
const byLemma = new Map();
for (const e of vocab.entries) byLemma.set(e.lemma, [...(byLemma.get(e.lemma) ?? []), e]);
for (const e of vocab.entries) {
  const same = byLemma.get(e.lemma);
  if (same.length > 1) e.homograph = same.indexOf(e) + 1;
  else delete e.homograph;
  // Lemmas not in the course yet stay in relatedLemmas until a later batch adds them.
  const wanted = [...(e.related ?? []), ...(e.relatedLemmas ?? [])];
  const rel = [...new Set(wanted.map((l) => (/^z\d+$/.test(l) ? l : byLemma.get(l)?.[0]?.id)).filter((x) => x && x !== e.id))];
  const pending = wanted.filter((l) => !/^z\d+$/.test(l) && !byLemma.has(l));
  if (rel.length) e.related = rel;
  else delete e.related;
  if (pending.length) e.relatedLemmas = pending;
  else delete e.relatedLemmas;
}
vocab.entries.sort((a, b) => a.order - b.order);
write('vocab.json', vocab);
write('levels.json', levels);
console.log(`Added ${draft.entries.length} words. The course now has ${vocab.entries.length} words in ${levels.units.length} units.`);
