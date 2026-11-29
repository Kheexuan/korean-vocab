// Adds (or replaces) a batch of units in data/vocab.json and data/levels.json from a draft file.
//
//   node tools/add-batch.cjs path/to/draft.cjs
//
// Draft format (CommonJS):
//   module.exports = { units: [ { id, title, goal, tier?, words: [WORD, ...] } ] }
//   WORD  = [lemma, pos, romanization, extra, senses]
//   extra = { homograph?, pron?, hanja?, forms?, note? }
//   sense = [gloss[], note|null, [[ko, en, form, level, compound?], ...2], [form, level, [[speaker, ko, en], ...]]]
//
// Re-running with the same file replaces those units. Entries are renumbered by unit, and
// words spelled the same get homograph numbers and are linked to each other.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const vPath = path.join(ROOT, 'data', 'vocab.json');
const lPath = path.join(ROOT, 'data', 'levels.json');
const vocab = JSON.parse(fs.readFileSync(vPath, 'utf8'));
const levels = JSON.parse(fs.readFileSync(lPath, 'utf8'));
const draft = require(path.resolve(process.argv[2]));

const unitIds = new Set(draft.units.map((u) => u.id));
const kept = vocab.entries.filter((e) => !unitIds.has(e.unit));

// Existing ids are kept; new words get the next free number.
// Ids already used by the replaced units count too, so a word added on a re-run never reuses one.
let nextNum = Math.max(0, ...vocab.entries.map((e) => Number(e.id.slice(1)))) + 1;
const replaced = vocab.entries.filter((e) => unitIds.has(e.unit));
const oldIdFor = new Map(replaced.map((e) => [`${e.unit}|${e.lemma}|${e.senses[0].gloss[0]}`, e.id]));
// Links from kept words to replaced ones are rebuilt below.
const replacedIds = new Set(replaced.map((e) => e.id));
for (const e of kept) if (e.related) e.related = e.related.filter((id) => !replacedIds.has(id));

const added = [];
for (const unit of draft.units) {
  if (unit.words.length === 0) continue;
  for (const [lemma, pos, rom, extra, senses] of unit.words) {
    const key = `${unit.id}|${lemma}|${senses[0][0][0]}`;
    const id = oldIdFor.get(key) ?? 'w' + String(nextNum++).padStart(3, '0');
    added.push({
      id, order: 0, unit: unit.id, tier: unit.tier ?? 'beginner',
      lemma, ...(extra.homograph ? { homograph: extra.homograph } : {}), pos, rom,
      ...(extra.pron ? { pron: extra.pron } : {}), ...(extra.hanja ? { hanja: extra.hanja } : {}),
      ...(extra.forms ? { forms: extra.forms } : {}), ...(extra.note ? { note: extra.note } : {}),
      senses: senses.map(([gloss, note, examples, [dForm, dLevel, lines]], si) => ({
        id: 's' + (si + 1), gloss, ...(note ? { note } : {}),
        examples: examples.map(([ko, en, form, level, compound]) => ({ ko, en, form, level, ...(compound ? { compound: true } : {}) })),
        dialogues: [{ lines: lines.map(([s, ko, en]) => ({ s, ko, en })), form: dForm, level: dLevel }],
      })),
      review: 'draft',
    });
  }
}

// Same word twice (same lemma + first gloss) is almost always a mistake.
const seen = new Map();
for (const e of [...kept, ...added]) {
  const k = `${e.lemma}|${e.senses[0].gloss[0]}`;
  if (seen.has(k)) { console.error(`DUPLICATE: ${e.lemma} "${e.senses[0].gloss[0]}" (${seen.get(k)} and ${e.id})`); process.exitCode = 1; }
  seen.set(k, e.id);
}
if (process.exitCode) process.exit(1);

vocab.entries = [...kept, ...added].sort((a, b) => a.unit - b.unit || (a.order || 1e9) - (b.order || 1e9));
vocab.entries.forEach((e, i) => { e.order = i + 1; });

// Words spelled the same: number them and link them both ways.
const byLemma = {};
for (const e of vocab.entries) (byLemma[e.lemma] ??= []).push(e);
for (const group of Object.values(byLemma)) {
  if (group.length < 2) continue;
  for (const e of group) {
    if (!e.homograph) {
      const used = new Set(group.map((o) => o.homograph).filter(Boolean));
      let n = 1;
      while (used.has(n)) n++;
      e.homograph = n;
      console.log(`numbered homograph ${e.id} ${e.lemma} → ${n}`);
    }
    e.related = [...new Set([...(e.related ?? []), ...group.filter((o) => o !== e).map((o) => o.id)])];
  }
}

levels.units = [...levels.units.filter((u) => !unitIds.has(u.id)), ...draft.units.map(({ id, title, goal, tier }) => ({ id, tier: tier ?? 'beginner', title, goal }))].sort((a, b) => a.id - b.id);
const total = vocab.entries.length;
vocab.meta.title = `Korean core vocabulary — ${total} words`;
fs.writeFileSync(vPath, JSON.stringify(vocab, null, 2) + '\n');
fs.writeFileSync(lPath, JSON.stringify(levels, null, 2) + '\n');
console.log(`Added ${added.length} words in ${draft.units.length} units → ${total} words, ${vocab.entries.reduce((n, e) => n + e.senses.length, 0)} meanings`);
