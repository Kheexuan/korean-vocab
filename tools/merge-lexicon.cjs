// Usage: node merge-lexicon.cjs <additions.cjs>
const fs = require('fs');
const path = require('path').join(__dirname, '..', 'data', 'lexicon.json');
const lex = JSON.parse(fs.readFileSync(path, 'utf8'));
const add = require(require('path').resolve(process.argv[2]));
let n = 0;
for (const sec of ['parts', 'words', 'context']) {
  lex[sec] = lex[sec] || {};
  for (const [k, v] of Object.entries(add[sec] || {})) {
    if (sec === 'parts' && lex.parts[k] && lex.parts[k] !== v) console.warn(`kept existing ${k}: "${lex.parts[k]}" (new: "${v}")`);
    else { lex[sec][k] = v; n++; }
  }
}
fs.writeFileSync(path, JSON.stringify(lex, null, 2) + '\n');
console.log(`Added ${n} lexicon items`);
