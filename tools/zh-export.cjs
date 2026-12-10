// Lists meanings to translate into Chinese, one per line, for units <from>..<to>:
//   key <TAB> Korean (hanja) <TAB> English glosses (; between) <TAB> English note <TAB> first example
// Entry notes use the bare entry id as key. Already translated keys are skipped unless --all.
// Usage: node tools/zh-export.cjs <fromUnit> <toUnit> [--all] > file.tsv
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const vocab = JSON.parse(fs.readFileSync(path.join(root, 'data/vocab.json'), 'utf8'));
const zhFile = path.join(root, 'data/zh/vocab.json');
const zh = fs.existsSync(zhFile) ? JSON.parse(fs.readFileSync(zhFile, 'utf8')) : {};
const [from, to] = process.argv.slice(2, 4).map(Number);
const all = process.argv.includes('--all');
const clean = (s) => String(s ?? '').replace(/[\t\n]/g, ' ');
const out = [];
for (const e of vocab.entries) {
  if (e.unit < from || e.unit > to) continue;
  const head = e.lemma + (e.homograph ? e.homograph : '') + (e.hanja ? ` (${e.hanja})` : '');
  if (e.note && (all || !zh[e.id]?.n)) out.push([e.id, head, '', clean(e.note), ''].join('\t'));
  for (const s of e.senses) {
    const k = `${e.id}:${s.id}`;
    if (!all && zh[k]?.g?.length && (!s.note || zh[k].n)) continue;
    const ex = s.examples[0];
    out.push([k, head, clean(s.gloss.join('; ')), clean(s.note), ex ? `${clean(ex.ko)} = ${clean(ex.en)}` : ''].join('\t'));
  }
}
process.stdout.write(out.join('\n') + (out.length ? '\n' : ''));
console.error(`${out.length} lines (units ${from}-${to})`);
