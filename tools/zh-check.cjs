// Checks the Chinese overlay: coverage, leftover Latin letters, duplicate glosses within a word,
// traditional characters, and notes for every meaning that has an English note.
// Usage: node tools/zh-check.cjs [fromUnit toUnit]
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const vocab = JSON.parse(fs.readFileSync(path.join(root, 'data/vocab.json'), 'utf8'));
const zh = JSON.parse(fs.readFileSync(process.env.ZH_FILE ? path.resolve(process.env.ZH_FILE) : path.join(root, 'data/zh/vocab.json'), 'utf8'));
const [from = 1, to = 1e9] = process.argv.slice(2, 4).map(Number);

// Latin letters are allowed only for these (abbreviations and names that are written this way in Chinese too).
const LATIN_OK = /^(?:[A-Z]{1,6}|[A-Z]\d*|SNS|KTX|YouTube|KakaoTalk|Kakao|PC|TV|CD|DVD|PPT|OK|App|app|Wi-Fi|WiFi|K-pop|IT|AI|DIY|PD|MC|CEO|MBTI|SUV|PT|SF|kg|km|cm|mm|ml|m)$/;
// A few common traditional characters, to catch a mixed-script draft.
const TRAD = /[們這個來說時會學對愛還電話開關車門問題見點從氣頭東買賣書長馬鳥魚錢銀]/;

let senses = 0, done = 0, notesWanted = 0, notesDone = 0;
const issues = [];
for (const e of vocab.entries) {
  if (e.unit < from || e.unit > to) continue;
  if (e.note) {
    notesWanted++;
    if (zh[e.id]?.n) notesDone++;
    else issues.push(`${e.id} ${e.lemma}: entry note missing`);
  }
  const seen = new Map();
  for (const s of e.senses) {
    senses++;
    const k = `${e.id}:${s.id}`;
    const o = zh[k];
    if (!o?.g?.length) { issues.push(`${k} ${e.lemma}: not translated`); continue; }
    done++;
    if (s.note) {
      notesWanted++;
      if (o.n) notesDone++;
      else issues.push(`${k} ${e.lemma}: note missing`);
    }
    const text = [...o.g, o.n ?? ''].join(' ');
    for (const w of text.match(/[A-Za-z][A-Za-z0-9.\-]*/g) ?? []) if (!LATIN_OK.test(w)) issues.push(`${k} ${e.lemma}: Latin "${w}"`);
    if (TRAD.test(text)) issues.push(`${k} ${e.lemma}: traditional character? ${text.match(TRAD)[0]}`);
    if (/[가-힣]/.test(o.g.join(''))) issues.push(`${k} ${e.lemma}: Hangul in gloss`);
    const label = o.g.join('，');
    if (e.senses.length > 1 && seen.has(label)) issues.push(`${k} ${e.lemma}: same Chinese as ${seen.get(label)}`);
    seen.set(label, k);
  }
}
for (const i of issues) console.log(i);
console.log(`meanings ${done}/${senses} · notes ${notesDone}/${notesWanted} · ${issues.length} issues`);
if (issues.some((i) => !/not translated|note missing/.test(i))) process.exitCode = 1;
