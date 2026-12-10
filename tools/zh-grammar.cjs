// Chinese for the grammar points (data/zh/grammar.json).
//   node tools/zh-grammar.cjs export <from> <to>    English text of points from..to (1-based, inclusive) as JSON
//   node tools/zh-grammar.cjs merge <file.json>…    merge translated JSON (same shape) into data/zh/grammar.json
//   node tools/zh-grammar.cjs check                 every point and field translated, same array lengths
// ZH_FILE=path makes merge/check use another file instead of data/zh/grammar.json.
// Only text a learner reads in their own language is exported: Korean (ko, tiles, fill-in options) stays.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const grammar = JSON.parse(fs.readFileSync(path.join(root, 'data/grammar.json'), 'utf8'));
const zhFile = process.env.ZH_FILE ? path.resolve(process.env.ZH_FILE) : path.join(root, 'data/zh/grammar.json');

/** The translatable text of a point, in the shape the app's overlay merges (arrays by index). */
function textOf(p) {
  return {
    title: p.title,
    pattern: p.pattern,
    meaning: p.meaning,
    explain: p.explain,
    forms: p.forms.map((f) => ({ when: f.when })),
    examples: p.examples.map((x) => ({ en: x.en })),
    understand: p.understand.map((q) => ({ q: q.q, options: q.options, why: q.why })),
    make: p.make.map((q) => ({ en: q.en, why: q.why })),
  };
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'export') {
  const [from, to] = args.map(Number);
  const out = {};
  grammar.points.slice(from - 1, to).forEach((p) => (out[p.id] = textOf(p)));
  console.log(JSON.stringify(out, null, 1));
} else if (cmd === 'merge') {
  const zh = fs.existsSync(zhFile) ? JSON.parse(fs.readFileSync(zhFile, 'utf8')) : {};
  for (const f of args) Object.assign(zh, JSON.parse(fs.readFileSync(f, 'utf8')));
  const ordered = {};
  for (const p of grammar.points) if (zh[p.id]) ordered[p.id] = zh[p.id];
  fs.mkdirSync(path.dirname(zhFile), { recursive: true });
  fs.writeFileSync(zhFile, JSON.stringify(ordered, null, 1) + '\n');
  console.log(`${Object.keys(ordered).length}/${grammar.points.length} points in ${path.relative(root, zhFile)}`);
} else if (cmd === 'check') {
  const zh = fs.existsSync(zhFile) ? JSON.parse(fs.readFileSync(zhFile, 'utf8')) : {};
  const issues = [];
  const walk = (en, cn, where) => {
    if (typeof en === 'string') {
      if (typeof cn !== 'string' || !cn.trim()) return issues.push(`${where}: missing`);
      // English words left in (Korean and abbreviations are fine).
      const latin = (cn.match(/[A-Za-z]{3,}/g) ?? []).filter((w) => !/^(TOPIK|SNS|KTX|OK)$/.test(w));
      if (latin.length) issues.push(`${where}: Latin "${latin.join(' ')}"`);
      return;
    }
    if (Array.isArray(en)) {
      if (!Array.isArray(cn) || cn.length !== en.length) return issues.push(`${where}: needs ${en.length} items`);
      return en.forEach((x, i) => walk(x, cn[i], `${where}[${i}]`));
    }
    for (const k of Object.keys(en)) walk(en[k], cn?.[k], `${where}.${k}`);
  };
  for (const p of grammar.points) {
    if (!zh[p.id]) { issues.push(`${p.id}: not translated`); continue; }
    walk(textOf(p), zh[p.id], p.id);
    const opts = zh[p.id].understand?.map((q) => q.options.join('|')) ?? [];
    zh[p.id].understand?.forEach((q, i) => new Set(q.options).size !== q.options.length && issues.push(`${p.id}.understand[${i}]: two options are the same`));
    void opts;
  }
  for (const i of issues) console.log(i);
  const done = grammar.points.filter((p) => zh[p.id]).length;
  console.log(`grammar points ${done}/${grammar.points.length} · ${issues.length} issues`);
  if (issues.some((i) => !i.endsWith('not translated'))) process.exitCode = 1;
} else {
  console.log('usage: export <from> <to> | merge <files…> | check');
}
