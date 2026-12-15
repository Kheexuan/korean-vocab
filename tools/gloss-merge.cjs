#!/usr/bin/env node
// Merges a Korean context review (chunks from tools/gloss-export.cjs) into the data.
//   node tools/gloss-merge.cjs review.json [more.json …]
// review.json: {
//   "glosses": { "<key>": { "우리": "our", "가다#2": "to go" } },  → data/lexicon.json "glosses"
//   "en":      { "<key>": "Closer English translation." },         → data/vocab.json
//   "zh":      { "our": "我们的" },                                 → Chinese for new glosses (tools/drafts/zh/glosses-hand.json)
//   "flags":   { "<key>": "note" }                                  → printed only
// }
// Glosses of locked parts (endings, grammar-tagged parts; see gloss-lib.cjs) are refused.
// Then: py tools/breakdown.py, node tools/zh-gloss.cjs build, node tools/zh-gloss.cjs check.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const { locked, gainsGrammar } = require('./gloss-lib.cjs');
const file = (p) => path.join(root, p);
const load = (p) => JSON.parse(fs.readFileSync(file(p), 'utf8'));
const vocab = load('data/vocab.json');
const lexicon = load('data/lexicon.json');
const bd = load('data/breakdown.json');
const handPath = 'tools/drafts/zh/glosses-hand.json';
const hand = load(handPath);
lexicon.glosses ??= {};

const target = (key) => {
  const [id, sid, a, b] = key.split(':');
  const sense = vocab.entries.find((e) => e.id === id)?.senses.find((s) => s.id === sid);
  if (!sense) return undefined;
  return b === undefined ? sense.examples[Number(a)] : sense.dialogues?.[Number(a.slice(1))]?.lines[Number(b)];
};
const n = { glosses: 0, refused: 0, en: 0, zh: 0, flags: 0, unknown: 0 };
for (const f of process.argv.slice(2)) {
  const r = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const [key, g] of Object.entries(r.glosses ?? {})) {
    if (!bd[key]) { n.unknown++; console.log(`unknown key ${key} (${path.basename(f)})`); continue; }
    // The part as built (before any earlier sentence gloss), found by spelling and appearance number.
    const built = (part) => {
      const [f, nth = '1'] = part.split('#');
      return bd[key].flatMap((w) => w.p).filter((p) => p.f === f)[Number(nth) - 1];
    };
    const ok = {};
    for (const [part, gloss] of Object.entries(g)) {
      const p = built(part);
      const f = part.split('#')[0];
      if (!p || locked(f, p.g) || gainsGrammar(f, p.g, gloss)) { n.refused++; console.log(`refused ${key} ${part}=${gloss}`); continue; }
      ok[part] = gloss;
    }
    if (!Object.keys(ok).length) continue;
    lexicon.glosses[key] = { ...(lexicon.glosses[key] ?? {}), ...ok };
    n.glosses++;
  }
  for (const [key, en] of Object.entries(r.en ?? {})) {
    const t = target(key);
    if (!t) { n.unknown++; console.log(`unknown key ${key} (${path.basename(f)})`); continue; }
    t.en = en;
    n.en++;
  }
  for (const [en, zh] of Object.entries(r.zh ?? {})) {
    if (hand[en]) continue;
    hand[en] = zh;
    n.zh++;
  }
  for (const [key, note] of Object.entries(r.flags ?? {})) {
    n.flags++;
    console.log(`FLAG ${key}: ${note}`);
  }
}
fs.writeFileSync(file('data/lexicon.json'), JSON.stringify(lexicon, null, 2) + '\n');
fs.writeFileSync(file('data/vocab.json'), JSON.stringify(vocab, null, 2) + '\n');
fs.writeFileSync(file(handPath), JSON.stringify(hand, null, 0).replace(/","/g, '",\n"') + '\n');
console.log(n);
