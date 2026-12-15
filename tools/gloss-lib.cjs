// Shared by tools/gloss-export.cjs and tools/gloss-merge.cjs.
// A part is "locked" when grammar notes may find it by its gloss, so its gloss must stay as built:
// endings (-어요) always; other parts when a grammar tag with that spelling and a gloss test (core/grammar.ts
// tagMatches: part.g includes tag.g) matches the current gloss, as with particles (은/는 "topic marker") or
// 있다 glossed "(-고 있다) …". 있다 "to be there, exist; to have" is not locked.
const fs = require('fs');
const path = require('path');
const grammar = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data/grammar.json'), 'utf8'));
const tests = new Map();
for (const p of grammar.points)
  for (const t of [...p.tags, ...(p.exclude ?? [])])
    if (t.g) tests.set(t.f, [...(tests.get(t.f) ?? []), t.g]);
/** Grammar glosses a part with this spelling can match. */
const grammarGlosses = (f) => tests.get(f) ?? [];
const locked = (f, g) => f.startsWith('-') || grammarGlosses(f).some((x) => g.includes(x));
/** True when a new gloss would start matching a grammar note it didn't match before. */
const gainsGrammar = (f, oldG, newG) => grammarGlosses(f).some((x) => newG.includes(x) && !oldG.includes(x));
module.exports = { locked, gainsGrammar };
