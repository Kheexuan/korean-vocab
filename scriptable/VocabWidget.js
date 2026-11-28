// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: red; icon-glyph: language;

// ─────────────────────────────────────────────────────────────
//  Korean Daily Words — home-screen & Lock Screen widget
//  Shows a Korean word, its English meanings and example sentences.
//  A new word every time iOS refreshes the widget. The script asks for a
//  refresh every 3 minutes, but iOS decides — usually every 15–60 minutes.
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

// Same formula as core/pick.ts. Each 3-minute slot of the day has its own word.
function hashString(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

const SLOT_MINUTES = 3;
function slotKey(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(Math.floor(d.getMinutes() / SLOT_MINUTES))}`;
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
  return entries[hashString(slotKey(date)) % entries.length];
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

function exampleBlock(w, ex, koSize, enSize, lines = 2) {
  addText(w, ex.ko, koSize, { medium: true, lines });
  addText(w, ex.en, enSize, { color: MUTED, lines });
}

// The shortest example of the word (and the meaning it belongs to). The Lock Screen shows
// this one, and the medium widget shows it first, so the same sentence appears everywhere.
function shortestExample(entry) {
  const pairs = entry.senses.flatMap((s) => s.examples.map((ex) => ({ s, ex })));
  return pairs.reduce((a, b) => (b.ex.ko.length < a.ex.ko.length ? b : a));
}

// Font sizes for the large widget, smaller when a word has many meanings and examples
// so that every example still fits (보다 has 4 meanings × 2 examples).
function largeSizes(entry) {
  const lines = entry.senses.length + 2 * entry.senses.reduce((n, s) => n + s.examples.length, 0);
  if (lines <= 6) return { lemma: 40, gloss: 17, ko: 16, en: 14, gap: 6 };
  if (lines <= 10) return { lemma: 36, gloss: 15, ko: 14, en: 12, gap: 4 };
  if (lines <= 15) return { lemma: 30, gloss: 13, ko: 12, en: 11, gap: 3 };
  return { lemma: 26, gloss: 12, ko: 11, en: 10, gap: 2 };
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
    // Same sentence as the Lock Screen first; a second one only for one-meaning words (room for it).
    const { ex } = shortestExample(entry);
    exampleBlock(w, ex, 13, 11, 1);
    if (senses.length === 1) {
      const other = senses[0].examples.find((x) => x !== ex);
      if (other) {
        w.addSpacer(3);
        exampleBlock(w, other, 13, 11, 1);
      }
    }
    w.addSpacer();
    return w;
  }

  // large / extraLarge (and the ▶ preview in Scriptable): every meaning with ALL its examples
  const z = largeSizes(entry);
  w.setPadding(14, 18, 14, 18);
  header(w, entry, z.lemma);
  if (entry.pron) addText(w, `[${entry.pron}]`, 11, { color: MUTED, lines: 1 });
  w.addSpacer(z.gap + 2);
  senses.forEach((s, i) => {
    addText(w, (senses.length > 1 ? `${i + 1}. ` : '') + glossText(s), z.gloss, { bold: true, lines: 1 });
    w.addSpacer(1);
    s.examples.forEach((ex) => {
      exampleBlock(w, ex, z.ko, z.en, 1);
      w.addSpacer(z.gap / 2);
    });
    w.addSpacer(z.gap);
  });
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
    // word + meaning, then the word's shortest example (also shown in the home-screen widgets).
    const { s, ex } = shortestExample(entry);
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

  // Ask iOS to refresh in 3 minutes (iOS may wait longer to save battery).
  const next = new Date(Date.now() + SLOT_MINUTES * 60 * 1000);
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
