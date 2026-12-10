// Chinese for the word-by-word breakdown glosses (data/zh/glosses.json: English gloss → Chinese).
// A gloss that is a word's own meaning (its first two glosses) is filled from data/zh/vocab.json;
// the rest (endings, particles, words with a sentence-specific gloss) are translated by hand.
//   node tools/zh-gloss.cjs export <from> <to>   untranslated glosses, most frequent first, numbered from 1: n TAB English TAB an example word
//   node tools/zh-gloss.cjs merge <file.tsv>…    lines: English TAB Chinese (the English exactly as exported)
//   node tools/zh-gloss.cjs build               (re)writes data/zh/glosses.json from the meanings + merged hand translations
//   node tools/zh-gloss.cjs check               coverage and Latin letters
// Hand translations are kept in tools/drafts/zh/glosses-hand.json (ZH_FILE=path to use another file).
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const vocab = JSON.parse(fs.readFileSync(path.join(root, 'data/vocab.json'), 'utf8'));
const zhVocab = JSON.parse(fs.readFileSync(path.join(root, 'data/zh/vocab.json'), 'utf8'));
const breakdown = JSON.parse(fs.readFileSync(path.join(root, 'data/breakdown.json'), 'utf8'));
const handFile = process.env.ZH_FILE ? path.resolve(process.env.ZH_FILE) : path.join(root, 'tools/drafts/zh/glosses-hand.json');
const outFile = path.join(root, 'data/zh/glosses.json');
const hand = fs.existsSync(handFile) ? JSON.parse(fs.readFileSync(handFile, 'utf8')) : {};

const byId = new Map(vocab.entries.map((e) => [e.id, e]));
const count = new Map();
const sample = new Map();
const auto = new Map();
for (const words of Object.values(breakdown))
  for (const w of words)
    for (const p of w.p) {
      count.set(p.g, (count.get(p.g) ?? 0) + 1);
      if (!sample.has(p.g)) sample.set(p.g, `${p.f} (in ${w.w})`);
      if (p.id && !auto.has(p.g)) {
        const e = byId.get(p.id);
        for (const s of e?.senses ?? []) {
          const z = zhVocab[`${e.id}:${s.id}`];
          if (z?.g && s.gloss.slice(0, 2).join(', ') === p.g) auto.set(p.g, z.g.slice(0, 2).join('，'));
        }
      }
    }
const todo = () => [...count.keys()].filter((g) => !auto.has(g) && !hand[g]).sort((a, b) => count.get(b) - count.get(a) || (a < b ? -1 : 1));

const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'export') {
  const [from, to] = args.map(Number);
  // Numbered against the full list as it was before any hand translation, so ranges stay put.
  const full = [...count.keys()].filter((g) => !auto.has(g)).sort((a, b) => count.get(b) - count.get(a) || (a < b ? -1 : 1));
  const out = [];
  full.forEach((g, i) => i + 1 >= from && i + 1 <= to && !hand[g] && out.push(`${i + 1}\t${g}\t${sample.get(g)}`));
  process.stdout.write(out.join('\n') + (out.length ? '\n' : ''));
  console.error(`${out.length} glosses (${from}-${to} of ${full.length})`);
} else if (cmd === 'merge') {
  let n = 0;
  const problems = [];
  for (const f of args)
    fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n').split('\n').forEach((line, i) => {
      if (!line.trim() || line.startsWith('#')) return;
      const [en, zh] = line.split('\t');
      if (!count.has(en)) return problems.push(`${path.basename(f)}:${i + 1} not a gloss in the breakdown: ${en}`);
      if (!zh?.trim()) return problems.push(`${path.basename(f)}:${i + 1} empty`);
      hand[en] = zh.trim();
      n++;
    });
  fs.mkdirSync(path.dirname(handFile), { recursive: true });
  fs.writeFileSync(handFile, JSON.stringify(hand, null, 0).replace(/","/g, '",\n"') + '\n');
  for (const p of problems) console.log('PROBLEM', p);
  console.log(`merged ${n}; ${Object.keys(hand).length} hand translations in ${path.relative(root, handFile)}`);
  if (problems.length) process.exitCode = 1;
} else if (cmd === 'build') {
  const out = {};
  for (const g of [...count.keys()].sort()) {
    const z = hand[g] ?? auto.get(g);
    if (z) out[g] = z;
  }
  fs.writeFileSync(outFile, JSON.stringify(out, null, 0).replace(/","/g, '",\n"') + '\n');
  console.log(`${Object.keys(out).length}/${count.size} glosses in data/zh/glosses.json (${auto.size} from meanings)`);
} else if (cmd === 'check') {
  const left = todo();
  const issues = [];
  for (const [en, zh] of Object.entries(hand)) {
    const latin = (zh.match(/[A-Za-z]{2,}/g) ?? []).filter((w) => !/^(TOPIK|KTX|SNS|PC|TV|OK|YouTube|KakaoTalk|IT|AI|App)$/.test(w));
    if (latin.length) issues.push(`${en} → ${zh}: Latin "${latin.join(' ')}"`);
  }
  for (const i of issues) console.log(i);
  console.log(`glosses ${count.size - left.length}/${count.size} (${left.length} left) · ${issues.length} issues`);
  if (issues.length) process.exitCode = 1;
} else {
  console.log('usage: export <from> <to> | merge <files…> | build | check');
}
