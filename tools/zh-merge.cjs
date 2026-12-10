// Merges translated lines into data/zh/vocab.json.
// Each line: key <TAB> Chinese glosses (； or ; between) <TAB> Chinese note (optional)
// For an entry note (key without ":"), the glosses column is empty and the note is the note.
// Lines starting with # and blank lines are ignored. Re-running with the same file is safe.
// Usage: node tools/zh-merge.cjs <file.tsv> [more files…]   (ZH_FILE=path writes to another file)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const vocab = JSON.parse(fs.readFileSync(path.join(root, 'data/vocab.json'), 'utf8'));
const zhFile = process.env.ZH_FILE ? path.resolve(process.env.ZH_FILE) : path.join(root, 'data/zh/vocab.json');
const zh = fs.existsSync(zhFile) ? JSON.parse(fs.readFileSync(zhFile, 'utf8')) : {};

const known = new Map();
for (const e of vocab.entries) {
  known.set(e.id, { note: !!e.note });
  for (const s of e.senses) known.set(`${e.id}:${s.id}`, { note: !!s.note });
}

let n = 0;
const problems = [];
for (const file of process.argv.slice(2)) {
  const lines = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').split('\n');
  lines.forEach((line, i) => {
    if (!line.trim() || line.startsWith('#')) return;
    const [key, glosses = '', note = ''] = line.split('\t').map((x) => x.trim());
    const where = `${path.basename(file)}:${i + 1}`;
    if (!known.has(key)) return problems.push(`${where} unknown key ${key}`);
    if (!key.includes(':')) {
      if (!note) return problems.push(`${where} entry note is empty`);
      zh[key] = { n: note };
    } else {
      const g = glosses.split(/[；;]/).map((x) => x.trim()).filter(Boolean);
      if (!g.length) return problems.push(`${where} no glosses`);
      zh[key] = { ...(zh[key] ?? {}), g };
      if (note) zh[key].n = note;
      else delete zh[key].n;
    }
    n++;
  });
}

// Keep the file in word-list order, one key per line, so diffs stay readable.
const order = [];
for (const e of vocab.entries) {
  order.push(e.id);
  for (const s of e.senses) order.push(`${e.id}:${s.id}`);
}
const body = order.filter((k) => zh[k]).map((k) => `${JSON.stringify(k)}:${JSON.stringify(zh[k])}`).join(',\n');
fs.mkdirSync(path.dirname(zhFile), { recursive: true });
fs.writeFileSync(zhFile, `{\n${body}\n}\n`);
for (const p of problems) console.log('PROBLEM', p);
console.log(`merged ${n} lines; ${Object.keys(zh).length} keys in ${path.relative(root, zhFile)}`);
if (problems.length) process.exitCode = 1;
