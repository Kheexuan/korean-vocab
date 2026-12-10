// Chinese translations of example sentences and conversation lines (`x` and `d` in data/zh/vocab.json).
//   node tools/zh-sent.cjs export <fromUnit> <toUnit> [--all]   lines: key TAB Korean TAB English (untranslated only, unless --all)
//   node tools/zh-sent.cjs merge <file.tsv>…                    lines: key TAB Chinese
//   node tools/zh-sent.cjs check [fromUnit toUnit]              coverage, Latin letters, traditional characters
// Keys: w006:s1:x0 = example 0 of meaning s1; w006:s1:d0:1 = conversation 0, line 1.
// ZH_FILE=path makes merge/check use another file instead of data/zh/vocab.json.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const vocab = JSON.parse(fs.readFileSync(path.join(root, 'data/vocab.json'), 'utf8'));
const zhFile = process.env.ZH_FILE ? path.resolve(process.env.ZH_FILE) : path.join(root, 'data/zh/vocab.json');
const readZh = () => (fs.existsSync(zhFile) ? JSON.parse(fs.readFileSync(zhFile, 'utf8')) : {});
const clean = (s) => String(s ?? '').replace(/[\t\n]/g, ' ');

/** Every sentence of units from..to: [key, senseKey, kind, index…, ko, en]. */
function* sentences(from, to) {
  for (const e of vocab.entries) {
    if (e.unit < from || e.unit > to) continue;
    for (const s of e.senses) {
      const sk = `${e.id}:${s.id}`;
      for (const [i, x] of s.examples.entries()) yield { key: `${sk}:x${i}`, sk, x: i, ko: x.ko, en: x.en };
      for (const [di, d] of (s.dialogues ?? []).entries())
        for (const [li, l] of d.lines.entries()) yield { key: `${sk}:d${di}:${li}`, sk, d: di, l: li, ko: l.ko, en: l.en, who: l.s };
    }
  }
}
const has = (zh, t) => (t.x !== undefined ? zh[t.sk]?.x?.[t.x] : zh[t.sk]?.d?.[t.d]?.[t.l]);

const LATIN_OK = /^(?:[A-Z]{1,6}|[A-Z]\d*|KTX|SNS|PC|TV|OK|YouTube|KakaoTalk|Kakao|Instagram|Excel|VISA|Visa|Wi-Fi|WiFi|K-pop|IT|AI|App|app|kg|km|cm|mm|ml|m|g|l|DIY|CEO|PPT|SUV|MBTI|PD|MC|PT|vs)$/;
const TRAD = /[們這個來說時會學對愛還電話開關車門問題見點從氣頭東買賣書長馬鳥魚錢銀樣裡邊過讓應該覺]/;

const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'export') {
  const [from, to] = args.slice(0, 2).map(Number);
  const all = args.includes('--all');
  const zh = readZh();
  const out = [];
  for (const t of sentences(from, to)) if (all || !has(zh, t)) out.push([t.key, clean(t.ko), clean(t.en)].join('\t'));
  process.stdout.write(out.join('\n') + (out.length ? '\n' : ''));
  console.error(`${out.length} lines (units ${from}-${to})`);
} else if (cmd === 'merge') {
  const zh = readZh();
  const known = new Map();
  for (const t of sentences(1, 1e9)) known.set(t.key, t);
  let n = 0;
  const problems = [];
  for (const file of args) {
    fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').split('\n').forEach((line, i) => {
      if (!line.trim() || line.startsWith('#')) return;
      const [key, text = ''] = line.split('\t').map((x) => x.trim());
      const t = known.get(key);
      const where = `${path.basename(file)}:${i + 1}`;
      if (!t) return problems.push(`${where} unknown key ${key}`);
      if (!text) return problems.push(`${where} empty translation`);
      const o = (zh[t.sk] ??= {});
      if (t.x !== undefined) (o.x ??= [])[t.x] = text;
      else ((o.d ??= [])[t.d] ??= [])[t.l] = text;
      n++;
    });
  }
  // Fill holes so the arrays stay valid JSON (null = not translated yet).
  for (const o of Object.values(zh)) {
    if (o.x) o.x = Array.from(o.x, (v) => v ?? null);
    if (o.d) o.d = Array.from(o.d, (ls) => Array.from(ls ?? [], (v) => v ?? null));
  }
  const order = [];
  for (const e of vocab.entries) {
    order.push(e.id);
    for (const s of e.senses) order.push(`${e.id}:${s.id}`);
  }
  const body = order.filter((k) => zh[k]).map((k) => `${JSON.stringify(k)}:${JSON.stringify(zh[k])}`).join(',\n');
  fs.mkdirSync(path.dirname(zhFile), { recursive: true });
  fs.writeFileSync(zhFile, `{\n${body}\n}\n`);
  for (const p of problems) console.log('PROBLEM', p);
  console.log(`merged ${n} lines into ${path.relative(root, zhFile)}`);
  if (problems.length) process.exitCode = 1;
} else if (cmd === 'check') {
  const [from = 1, to = 1e9] = args.slice(0, 2).map(Number);
  const zh = readZh();
  let total = 0, done = 0;
  const issues = [];
  for (const t of sentences(from, to)) {
    total++;
    const text = has(zh, t);
    if (!text) { issues.push(`${t.key}: not translated`); continue; }
    done++;
    for (const w of text.match(/[A-Za-z][A-Za-z0-9.\-]*/g) ?? []) if (!LATIN_OK.test(w)) issues.push(`${t.key}: Latin "${w}"`);
    if (TRAD.test(text)) issues.push(`${t.key}: traditional character? ${text.match(TRAD)[0]}`);
    if (/[他她]/.test(text.replace(/吉他|其他|他人|他乡|他们/g, "")) && !/\b(he|she|him|her|his|hers)\b/i.test(t.en)) issues.push(`${t.key}: 他/她 where the English has no he/she`);
  }
  const shown = issues.filter((i) => !i.endsWith('not translated'));
  for (const i of shown) console.log(i);
  console.log(`sentences ${done}/${total} · ${shown.length} issues`);
  if (shown.length) process.exitCode = 1;
} else {
  console.log('usage: export <from> <to> [--all] | merge <files…> | check [from to]');
}
