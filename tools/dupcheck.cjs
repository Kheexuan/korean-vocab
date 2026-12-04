// usage: node dupcheck.cjs word word ...  -> prints the words that are NOT yet covered (lemma, 하다/되다 pair, or a listed form)
const v = require('../data/vocab.json');
const have = new Set();
for (const e of v.entries) {
  have.add(e.lemma);
  for (const f of e.forms || []) have.add(f);
  for (const suf of ['하다', '되다']) if (e.lemma.endsWith(suf)) have.add(e.lemma.slice(0, -2));
}
const free = [], taken = [];
for (const w of process.argv.slice(2)) {
  const bare = w.replace(/\s/g, '');
  (have.has(w) || have.has(bare) || have.has(w + '하다') || have.has(w + '되다') ? taken : free).push(w);
}
console.log('FREE', free.length + ':', free.join(' '));
console.log('TAKEN', taken.length + ':', taken.join(' '));
