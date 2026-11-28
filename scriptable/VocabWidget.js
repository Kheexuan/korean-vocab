// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: red; icon-glyph: language;

// ─────────────────────────────────────────────────────────────
//  Korean Daily Words — home-screen & Lock Screen widget
//  Shows a Korean word, its English meanings and example sentences.
//  A new word every hour (iOS decides the exact refresh moment).
//
//  SETUP: paste your two addresses below (they are shown in the
//  app under Settings → Home-screen widget).
// ─────────────────────────────────────────────────────────────
const DATA_URL = 'https://kheexuan.github.io/korean-vocab/vocab.json';
const APP_URL = 'https://kheexuan.github.io/korean-vocab/';

// Optional: long-press the widget → Edit Widget → Parameter.
//   Leave empty for all words, or type unit numbers such as  1  or  1,2
// ─────────────────────────────────────────────────────────────

const CACHE_FILE = 'korean-vocab-cache.json';
const RED = new Color('#cd2e3a');
const INK = Color.dynamic(new Color('#1d1f24'), new Color('#eceef2'));
const MUTED = Color.dynamic(new Color('#6b6f78'), new Color('#9aa0ab'));
const BG = Color.dynamic(new Color('#fbf9f5'), new Color('#1c1e24'));

// Same formula as core/pick.ts, so the app shows the same "word of the hour".
function hashString(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function hourKey(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}`;
}

async function loadVocab() {
  const fm = FileManager.local();
  const path = fm.joinPath(fm.documentsDirectory(), CACHE_FILE);
  try {
    if (DATA_URL.includes('YOUR-GITHUB-NAME')) throw new Error('DATA_URL not set');
    const req = new Request(DATA_URL);
    req.timeoutInterval = 10;
    const data = await req.loadJSON();
    if (!data || !Array.isArray(data.entries) || data.entries.length === 0) throw new Error('bad data');
    fm.writeString(path, JSON.stringify(data));
    return data;
  } catch (e) {
    // Offline or not set up yet: use the last copy we saved.
    if (fm.fileExists(path)) return JSON.parse(fm.readString(path));
    return null;
  }
}

function chooseEntry(data, date, param) {
  let entries = [...data.entries].sort((a, b) => a.order - b.order);
  const units = String(param || '').split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => !isNaN(n));
  if (units.length) {
    const filtered = entries.filter((e) => units.includes(e.unit));
    if (filtered.length) entries = filtered;
  }
  return entries[hashString(hourKey(date)) % entries.length];
}

const glossText = (sense) => sense.gloss.join(', ');

function addText(stack, text, size, opts = {}) {
  const t = stack.addText(text);
  t.font = opts.bold ? Font.boldSystemFont(size) : opts.medium ? Font.mediumSystemFont(size) : Font.systemFont(size);
  t.textColor = opts.color || INK;
  if (opts.lines) t.lineLimit = opts.lines;
  t.minimumScaleFactor = opts.scale || 0.6;
  return t;
}

function header(w, entry, size) {
  const row = w.addStack();
  row.layoutHorizontally();
  row.bottomAlignContent();
  addText(row, entry.lemma, size, { bold: true, lines: 1, scale: 0.5 });
  if (entry.homograph) addText(row, ` ${entry.homograph}`, size * 0.45, { color: MUTED, lines: 1 });
  row.addSpacer(8);
  addText(row, entry.rom, Math.max(11, size * 0.38), { color: MUTED, lines: 1 });
  row.addSpacer();
}

function exampleBlock(w, ex, koSize, enSize) {
  addText(w, ex.ko, koSize, { medium: true, lines: 2 });
  addText(w, ex.en, enSize, { color: MUTED, lines: 2 });
}

function buildHome(entry, family) {
  const w = new ListWidget();
  w.backgroundColor = BG;
  w.url = `${APP_URL}#word=${entry.id}`;
  const senses = entry.senses;

  if (family === 'small') {
    w.setPadding(14, 14, 14, 14);
    addText(w, 'KOREAN', 9, { bold: true, color: RED });
    w.addSpacer(2);
    addText(w, entry.lemma + (entry.homograph ? ` ${entry.homograph}` : ''), 34, { bold: true, lines: 1, scale: 0.4 });
    addText(w, entry.rom, 11, { color: MUTED, lines: 1 });
    w.addSpacer(6);
    senses.slice(0, 3).forEach((s, i) => addText(w, (senses.length > 1 ? `${i + 1}. ` : '') + s.gloss[0], 13, { medium: true, lines: 1 }));
    w.addSpacer();
    return w;
  }

  if (family === 'medium') {
    w.setPadding(14, 16, 14, 16);
    header(w, entry, 28);
    w.addSpacer(4);
    const meanings = senses.map((s, i) => (senses.length > 1 ? `${i + 1}. ` : '') + glossText(s)).join('   ');
    addText(w, meanings, 14, { bold: true, lines: 2 });
    w.addSpacer(6);
    exampleBlock(w, senses[0].examples[0], 14, 12);
    w.addSpacer();
    return w;
  }

  // large / extraLarge: every meaning with examples
  w.setPadding(16, 18, 16, 18);
  addText(w, 'WORD OF THE HOUR', 10, { bold: true, color: RED });
  w.addSpacer(4);
  header(w, entry, 40);
  if (entry.pron) addText(w, `[${entry.pron}]`, 12, { color: MUTED, lines: 1 });
  w.addSpacer(8);
  const maxSenses = family === 'extraLarge' ? 4 : 3;
  const perSense = senses.length === 1 ? 2 : 1;
  senses.slice(0, maxSenses).forEach((s, i) => {
    addText(w, (senses.length > 1 ? `${i + 1}. ` : '') + glossText(s), 16, { bold: true, lines: 1 });
    w.addSpacer(2);
    s.examples.slice(0, perSense).forEach((ex) => {
      exampleBlock(w, ex, 15, 13);
      w.addSpacer(4);
    });
    w.addSpacer(6);
  });
  if (senses.length > maxSenses) addText(w, `+${senses.length - maxSenses} more meaning(s) in the app`, 11, { color: MUTED });
  w.addSpacer();
  return w;
}

function buildLockScreen(entry, family) {
  const w = new ListWidget();
  w.url = `${APP_URL}#word=${entry.id}`;
  const first = entry.senses[0].gloss[0];
  if (family === 'accessoryInline') {
    addText(w, `${entry.lemma} · ${first}`, 14, { lines: 1 });
  } else if (family === 'accessoryCircular') {
    w.addSpacer();
    const t = addText(w, entry.lemma, 18, { bold: true, lines: 1, scale: 0.4 });
    t.centerAlignText();
    w.addSpacer();
  } else {
    // Rectangular Lock Screen widget: iOS gives about 3 short lines, so use all three —
    // word + meaning, a short Korean example, and its English translation.
    // The shortest example fits best; its meaning is the one shown on line 1.
    const pairs = entry.senses.flatMap((s) => s.examples.map((ex) => ({ s, ex })));
    const { s, ex } = pairs.reduce((a, b) => (b.ex.ko.length < a.ex.ko.length ? b : a));
    addText(w, `${entry.lemma}  ${s.gloss[0]}`, 15, { bold: true, lines: 1, scale: 0.6 });
    addText(w, ex.ko, 13, { lines: 1, scale: 0.6 });
    addText(w, ex.en, 11, { lines: 1, scale: 0.6 });
  }
  return w;
}

function buildMessage(text) {
  const w = new ListWidget();
  w.backgroundColor = BG;
  addText(w, '한국어', 20, { bold: true, color: RED });
  w.addSpacer(4);
  addText(w, text, 13, { lines: 4 });
  return w;
}

async function main() {
  const family = config.widgetFamily || 'large';
  const data = await loadVocab();
  let widget;
  if (!data) {
    widget = buildMessage('Open the script in Scriptable and paste your DATA_URL and APP_URL at the top.');
  } else {
    const entry = chooseEntry(data, new Date(), args.widgetParameter);
    widget = family.startsWith('accessory') ? buildLockScreen(entry, family) : buildHome(entry, family);
  }

  // Ask iOS to refresh at the start of the next hour.
  const next = new Date();
  next.setMinutes(60, 5, 0);
  widget.refreshAfterDate = next;

  if (config.runsInWidget) {
    Script.setWidget(widget);
  } else {
    // Running inside the Scriptable app: show a preview.
    await widget.presentLarge();
  }
  Script.complete();
}

await main();
