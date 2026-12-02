// Applies a native speaker's review file (exported from Settings → Review sentences).
//
//   node tools/apply-review.cjs korean-review-2026-12-02.json
//
// Approved words get "review": "approved" in data/vocab.json (unless a flagged copy of them is
// still waiting). Flagged sentences are added to data/review-flags.json with the reviewer's note,
// for fixing (tools/apply-fixes.cjs); remove an item there once it is fixed, then mark the word
// approved. Words or sentences that changed since the review are reported, not applied.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const vocabFile = path.join(root, 'data', 'vocab.json');
const flagsFile = path.join(root, 'data', 'review-flags.json');
const raw = fs.readFileSync(vocabFile, 'utf8');
const vocab = JSON.parse(raw);
const review = JSON.parse(fs.readFileSync(path.resolve(process.argv[2]), 'utf8'));
if (review.kind !== 'korean-vocab-review' || review.version !== 1) throw new Error('Not a review file from this app.');

const byId = new Map(vocab.entries.map((e) => [e.id, e]));
const flags = fs.existsSync(flagsFile) ? JSON.parse(fs.readFileSync(flagsFile, 'utf8')) : { items: [] };
const waiting = new Set([...flags.items.map((x) => x.id), ...review.flagged.map((f) => f.id)]);

let approved = 0;
const skipped = [];
for (const id of review.approved) {
  const e = byId.get(id);
  if (!e) skipped.push(`${id}: no longer in the word list`);
  else if (waiting.has(id)) skipped.push(`${id} ${e.lemma}: still has flagged sentences to fix`);
  else if (e.review !== 'approved') {
    e.review = 'approved';
    approved++;
  }
}

// Sentence text by key, to spot sentences that were changed after the reviewer saw them.
const textOf = (e, key) => {
  const [, sid, rest, li] = key.split(':');
  const s = e.senses.find((x) => x.id === sid);
  if (!s) return undefined;
  if (rest.startsWith('d')) return s.dialogues?.[Number(rest.slice(1))]?.lines[Number(li)]?.ko;
  return s.examples[Number(rest)]?.ko;
};

let added = 0;
for (const f of review.flagged) {
  const e = byId.get(f.id);
  if (!e) {
    skipped.push(`${f.id}: no longer in the word list`);
    continue;
  }
  const sentences = f.sentences.map((s) => ({ ...s, ...(textOf(e, s.key) !== s.ko ? { changed: true } : {}) }));
  flags.items = flags.items.filter((x) => x.id !== f.id);
  flags.items.push({ id: f.id, lemma: f.lemma, ...(f.note ? { note: f.note } : {}), reviewed: review.exportedAt, sentences });
  added++;
}

const indent = raw.match(/^\{\r?\n( +)/)[1].length;
fs.writeFileSync(vocabFile, JSON.stringify(vocab, null, indent) + '\n');
fs.writeFileSync(flagsFile, JSON.stringify(flags, null, 1) + '\n');
console.log(`Approved ${approved} words; ${added} words with flagged sentences → data/review-flags.json (${flags.items.length} waiting).`);
for (const s of skipped) console.log('  skipped', s);
