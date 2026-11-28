// Applies review corrections to data/vocab.json.
//
//   node tools/apply-fixes.cjs fixes.cjs
//
// fixes.cjs exports an array of:
//   [entryId, find, replace]          replace exact text in any string inside that entry
//   [entryId, { set: 'path', value }] set a field by path, e.g. 'senses.0.examples.1.level'
// Every fix must match at least once, or the script stops without writing.
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'data', 'vocab.json');
const vocab = JSON.parse(fs.readFileSync(file, 'utf8'));
const fixes = require(path.resolve(process.argv[2]));
const byId = new Map(vocab.entries.map((e) => [e.id, e]));

function replaceIn(obj, find, repl) {
  let n = 0;
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (typeof v === 'string' && v.includes(find)) { obj[k] = v.split(find).join(repl); n++; }
    else if (v && typeof v === 'object') n += replaceIn(v, find, repl);
  }
  return n;
}

let failed = 0, applied = 0;
for (const fx of fixes) {
  const e = byId.get(fx[0]);
  if (!e) { console.log('NO ENTRY', fx[0]); failed++; continue; }
  if (typeof fx[1] === 'object') {
    const keys = fx[1].set.split('.');
    let o = e;
    for (const k of keys.slice(0, -1)) o = o?.[k];
    if (!o || typeof o !== 'object') { console.log('BAD PATH', fx[0], fx[1].set); failed++; continue; }
    o[keys.at(-1)] = fx[1].value; applied++;
  } else {
    const n = replaceIn(e, fx[1], fx[2]);
    if (!n) { console.log('NOT FOUND', fx[0], JSON.stringify(fx[1])); failed++; } else applied++;
  }
}
if (failed) { console.log(`${failed} fix(es) did not apply; nothing written.`); process.exit(1); }
fs.writeFileSync(file, JSON.stringify(vocab, null, 2) + '\n');
console.log(`Applied ${applied} fixes.`);
