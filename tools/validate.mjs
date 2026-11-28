// Structural checks for data/vocab.json. Run: npm run validate
// Exits with code 1 if any ERROR is found. WARN lines are advisory.
import { readFileSync } from 'node:fs';

const vocab = JSON.parse(readFileSync(new URL('../data/vocab.json', import.meta.url), 'utf8'));
const levels = JSON.parse(readFileSync(new URL('../data/levels.json', import.meta.url), 'utf8'));

const POS = new Set(['noun', 'pronoun', 'numeral', 'verb', 'adjective', 'adverb', 'determiner', 'interjection', 'expression']);
const SPEECH = new Set(Object.keys(vocab.meta.speechLevels));
const REVIEW = new Set(['draft', 'approved', 'rejected']);
const tiers = new Set(levels.tiers.map((t) => t.id));
const units = new Map(levels.units.map((u) => [u.id, u]));
const HANGUL = /[가-힣]/;

const errors = [];
const warns = [];
const err = (id, msg) => errors.push(`ERROR ${id}: ${msg}`);
const warn = (id, msg) => warns.push(`WARN  ${id}: ${msg}`);

const entries = vocab.entries;
const byId = new Map();
const seenSentences = new Map();

entries.forEach((e, i) => {
  const id = e.id ?? `#${i}`;
  if (byId.has(id)) err(id, 'duplicate id');
  byId.set(id, e);
  if (e.order !== i + 1) err(id, `order ${e.order} should be ${i + 1}`);
  if (!e.lemma || !HANGUL.test(e.lemma)) err(id, 'lemma missing or not Hangul');
  if (!POS.has(e.pos)) err(id, `unknown pos "${e.pos}"`);
  if (!tiers.has(e.tier)) err(id, `unknown tier "${e.tier}"`);
  const unit = units.get(e.unit);
  if (!unit) err(id, `unknown unit ${e.unit}`);
  else if (unit.tier !== e.tier) err(id, `unit ${e.unit} belongs to tier ${unit.tier}`);
  if (!/^[a-z' -]+$/.test(e.rom ?? '')) err(id, `romanization "${e.rom}" must be lowercase Latin letters`);
  if (!REVIEW.has(e.review)) err(id, `review must be one of ${[...REVIEW].join(', ')}`);
  if ((e.pos === 'verb' || e.pos === 'adjective') && !e.lemma.endsWith('다')) err(id, 'verb/adjective lemma should be the dictionary form ending in 다');

  if (!Array.isArray(e.senses) || e.senses.length === 0) err(id, 'no senses');
  const senseIds = new Set();
  (e.senses ?? []).forEach((s, si) => {
    const sid = `${id}/${s.id ?? si}`;
    if (!s.id || senseIds.has(s.id)) err(sid, 'sense id missing or duplicated');
    senseIds.add(s.id);
    if (!Array.isArray(s.gloss) || s.gloss.length === 0 || s.gloss.some((g) => !g.trim())) err(sid, 'gloss must be a non-empty list');
    if (!Array.isArray(s.examples) || s.examples.length < 2) err(sid, 'needs at least 2 examples');
    (s.examples ?? []).forEach((x, xi) => {
      const xid = `${sid}/e${xi + 1}`;
      if (!x.ko || !HANGUL.test(x.ko)) err(xid, 'Korean sentence missing');
      if (!x.en || !x.en.trim()) err(xid, 'English translation missing');
      if (!x.form || !x.ko?.includes(x.form)) err(xid, `form "${x.form}" does not appear in "${x.ko}"`);
      else if (x.ko.indexOf(x.form) !== x.ko.lastIndexOf(x.form)) warn(xid, `"${x.form}" appears more than once — the highlight may land on the wrong one`);
      if (!SPEECH.has(x.level)) err(xid, `unknown speech level "${x.level}"`);
      if (!/[.?!…]$/.test(x.ko?.trim() ?? '')) warn(xid, 'Korean sentence has no final punctuation');
      if (e.tier === 'beginner' && [...(x.ko ?? '')].length > 30) warn(xid, 'long sentence for a beginner');
      if (/당신/.test(x.ko ?? '')) warn(xid, '당신 is rarely natural in conversation');
      if (x.level === 'haeyo' && /(습니다|습니까)[.?!]?$/.test(x.ko ?? '')) warn(xid, 'tagged haeyo but ends in 합니다체');
      const prev = seenSentences.get(x.ko);
      if (prev) warn(xid, `same sentence also used in ${prev}`);
      else seenSentences.set(x.ko, xid);
    });
    // Conversation examples: every meaning needs at least one short dialogue.
    if (!Array.isArray(s.dialogues) || s.dialogues.length === 0) err(sid, 'needs at least 1 conversation (dialogues)');
    (s.dialogues ?? []).forEach((d, di) => {
      const did = `${sid}/d${di + 1}`;
      if (!Array.isArray(d.lines) || d.lines.length < 2 || d.lines.length > 4) err(did, 'a conversation needs 2–4 lines');
      if (!SPEECH.has(d.level)) err(did, `unknown speech level "${d.level}"`);
      if (!d.form || !d.lines?.some((l) => l.ko.includes(d.form))) err(did, `form "${d.form}" does not appear in any line`);
      (d.lines ?? []).forEach((l, li) => {
        if (l.s !== (li % 2 === 0 ? 'A' : 'B')) err(did, 'speakers must alternate A, B, A …');
        if (!l.ko || !HANGUL.test(l.ko)) err(did, `line ${li + 1}: Korean missing`);
        if (!l.en || !l.en.trim()) err(did, `line ${li + 1}: English missing`);
        if (!/[.?!…,]$/.test(l.ko.trim())) warn(did, `line ${li + 1} has no final punctuation`);
        if (/당신/.test(l.ko)) warn(did, '당신 is rarely natural in conversation');
      });
    });
  });
});

// Related links must point to real entries and should be two-way.
for (const e of entries) {
  for (const r of e.related ?? []) {
    const other = byId.get(r);
    if (!other) err(e.id, `related id ${r} does not exist`);
    else if (!(other.related ?? []).includes(e.id)) warn(e.id, `${r} does not link back`);
  }
}

// Words with the same spelling must be numbered homographs and linked.
const byLemma = new Map();
for (const e of entries) byLemma.set(e.lemma, [...(byLemma.get(e.lemma) ?? []), e]);
for (const [lemma, group] of byLemma) {
  if (group.length < 2) continue;
  const nums = group.map((e) => e.homograph);
  if (nums.some((n) => typeof n !== 'number') || new Set(nums).size !== nums.length) {
    err(group.map((e) => e.id).join(','), `"${lemma}" appears ${group.length} times: give each a unique homograph number`);
  }
  for (const e of group) {
    for (const o of group) if (o !== e && !(e.related ?? []).includes(o.id)) err(e.id, `homograph ${o.id} (${lemma}) not in related`);
  }
}

// The word-by-word breakdown (data/breakdown.json) must match the current sentences.
// If you edit a sentence, run:  py tools/breakdown.py
const breakdown = JSON.parse(readFileSync(new URL('../data/breakdown.json', import.meta.url), 'utf8'));
const sentencesOf = (e, s) => [
  ...s.examples.map((x, n) => [`${e.id}:${s.id}:${n}`, x.ko]),
  ...(s.dialogues ?? []).flatMap((d, di) => d.lines.map((l, li) => [`${e.id}:${s.id}:d${di}:${li}`, l.ko])),
];
for (const e of entries) {
  for (const s of e.senses) {
    sentencesOf(e, s).forEach(([key, ko]) => {
      const x = { ko };
      const words = breakdown[key];
      const expected = x.ko.split(' ').map((w) => w.replace(/[.?!,…—]+$/, '')).filter(Boolean);
      if (!words) err(key, 'no word-by-word breakdown — run: py tools/breakdown.py');
      else if (words.map((w) => w.w).join(' ') !== expected.join(' ')) err(key, `breakdown is out of date for "${x.ko}" — run: py tools/breakdown.py`);
      else if (words.some((w) => w.p.length === 0 || w.p.some((p) => !p.g))) err(key, 'breakdown has a word without a meaning');
    });
  }
}

const senses = entries.reduce((n, e) => n + e.senses.length, 0);
const examples = entries.reduce((n, e) => n + e.senses.reduce((m, s) => m + s.examples.length, 0), 0);
for (const l of [...errors, ...warns]) console.log(l);
console.log(`\n${entries.length} entries, ${senses} senses, ${examples} examples — ${errors.length} errors, ${warns.length} warnings`);
const approved = entries.filter((e) => e.review === 'approved').length;
console.log(`Native review: ${approved}/${entries.length} approved`);
process.exit(errors.length ? 1 : 0);
