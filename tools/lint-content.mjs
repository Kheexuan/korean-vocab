// Content lint: flags things worth a human look (not hard errors).
//   node tools/lint-content.mjs            summary + list
//   node tools/lint-content.mjs --units 1-10
import { readFileSync } from 'node:fs';

const vocab = JSON.parse(readFileSync(new URL('../data/vocab.json', import.meta.url), 'utf8'));
const arg = process.argv.indexOf('--units');
const [uFrom, uTo] = arg > 0 ? process.argv[arg + 1].split('-').map(Number) : [1, 999];

const issues = [];
const flag = (where, kind, text) => issues.push({ where, kind, text });

// Last sentence of a line (dialogue lines can hold two sentences).
const lastSentence = (ko) => {
  const parts = ko.trim().split(/(?<=[.?!])\s+/);
  return parts[parts.length - 1];
};
const strip = (s) => s.replace(/[.?!…~"'’”)\]]+$/u, '').trim();

const POLITE = /(요|죠|쵸|니다|니까|시오|십시오)$/;
const kind = (sent) => { const end = strip(sent); if (!end || !/[가-힣]$/.test(end)) return null; return POLITE.test(end) ? (/(니다|니까|시오)$/.test(end) && !/라니까$/.test(end) ? 'formal' : 'polite') : 'plain'; };
// Single example: judge its last sentence.
function checkLevel(where, ko, level) {
  const k = kind(lastSentence(ko)); if (!k) return;
  if (level === 'haeyo' && k === 'plain') flag(where, 'level', 'haeyo but plain ending: ' + ko);
  if (level === 'banmal' && k !== 'plain') flag(where, 'level', 'banmal but polite ending: ' + ko);
  if (level === 'hapsyo' && k !== 'formal') flag(where, 'level', 'hapsyo but not -ㅂ니다: ' + ko);
}
// Dialogue: judge by how many lines fit the label.
function checkDialogue(where, lines, level) {
  const ks = lines.map((l) => kind(lastSentence(l.ko))).filter(Boolean);
  const plain = ks.filter((k) => k === 'plain').length, pol = ks.length - plain;
  if (level === 'haeyo' && pol === 0) flag(where, 'dlevel', 'haeyo label but every line is casual: ' + lines.map((l) => l.ko).join(' / '));
  if (level === 'banmal' && plain === 0) flag(where, 'dlevel', 'banmal label but every line is polite: ' + lines.map((l) => l.ko).join(' / '));
  if (level === 'hapsyo' && !ks.includes('formal')) flag(where, 'dlevel', 'hapsyo label but no -ㅂ니다 line: ' + lines.map((l) => l.ko).join(' / '));
  if (level === 'haeyo' && plain > 0 && pol > 0) flag(where, 'dmix', lines.map((l) => l.ko).join(' / '));
}

function checkKo(where, ko) {
  if (/\s{2,}/.test(ko) || ko !== ko.trim()) flag(where, 'spacing', ko);
  if (!/[.?!…~]$|요$|다$/.test(ko.trim())) flag(where, 'ko-punct', ko);
  if (/[a-zA-Z]{3,}/.test(ko) && !/(KTX|TOPIK|TOEIC|PC|SNS|OK|K팝|T)/.test(ko)) flag(where, 'latin-in-ko', ko);
  if (/ [.,?!]/.test(ko)) flag(where, 'space-before-punct', ko);
}

function checkEn(where, en) {
  if (!en || !en.trim()) return flag(where, 'en-empty', en);
  if (/\s{2,}/.test(en) || en !== en.trim()) flag(where, 'en-spacing', en);
  if (!/^[A-Z0-9"'“‘(¡¿]/.test(en) && !/^(iPhone|e\.g\.)/.test(en)) flag(where, 'en-case', en);
  if (!/[.?!…"'”’)]$/.test(en)) flag(where, 'en-punct', en);
  if (/\b(she|her|hers|he|him|his)\b/i.test(en)) flag(where, 'pronoun', en);
}

const glossOwners = new Map();
for (const e of vocab.entries) {
  if (e.unit < uFrom || e.unit > uTo) continue;
  if (e.pron && /[a-zA-Z]/.test(e.pron)) flag(e.id, 'pron', e.pron);
  if (!/^[a-z' -]+$/.test(e.rom)) flag(e.id, 'rom', e.rom);
  for (const s of e.senses) {
    for (const g of s.gloss) {
      const k = g.toLowerCase().replace(/\s*\(.*?\)\s*/g, '').trim();
      if (!glossOwners.has(k)) glossOwners.set(k, new Set());
      glossOwners.get(k).add(e.lemma);
    }
    s.examples.forEach((x, i) => {
      const w = `${e.id}/${s.id}/e${i + 1} ${e.lemma}`;
      checkKo(w, x.ko); checkEn(w, x.en); checkLevel(w, x.ko, x.level);
    });
    (s.dialogues || []).forEach((d, di) => { checkDialogue(`${e.id}/${s.id}/d${di + 1} ${e.lemma}`, d.lines, d.level); d.lines.forEach((l, li) => {
      const w = `${e.id}/${s.id}/d${di + 1}:${li + 1} ${e.lemma}`;
      checkKo(w, l.ko); checkEn(w, l.en);
    }); });
  }
}

const counts = {};
for (const i of issues) counts[i.kind] = (counts[i.kind] || 0) + 1;
console.log('Counts:', counts);
const hide = process.argv.includes('--all') ? [] : ['pronoun', 'dmix'];
const show = issues.filter((i) => !hide.includes(i.kind));
for (const i of show) console.log(`${i.kind.padEnd(12)} ${i.where}  ${i.text}`);
if (process.argv.includes('--gloss')) {
  for (const [g, set] of glossOwners) if (set.size > 2) console.log('shared gloss', g, [...set].join(' '));
}
