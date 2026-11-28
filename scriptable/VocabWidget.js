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

// Full page shown when you tap ▶ in Scriptable: every meaning, every example and every
// conversation, with translations. (A widget is too small for all of it.)
function fullPageHtml(entry) {
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const mark = (ko, form) => {
    const i = ko.indexOf(form);
    return i < 0 ? esc(ko) : esc(ko.slice(0, i)) + '<mark>' + esc(form) + '</mark>' + esc(ko.slice(i + form.length));
  };
  const senses = entry.senses.map((s, i) => `
    <section>
      <h2>${entry.senses.length > 1 ? (i + 1) + '. ' : ''}${esc(s.gloss.join(', '))}</h2>
      ${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}
      ${s.examples.map((x) => `<div class="ex"><p class="ko">${mark(x.ko, x.form)}</p><p class="en">${esc(x.en)}</p></div>`).join('')}
      ${(s.dialogues || []).map((d) => `
        <div class="conv"><p class="label">In conversation</p>
        ${d.lines.map((l) => `<div class="line"><b class="who ${l.s}">${l.s}</b><div><p class="ko">${mark(l.ko, d.form)}</p><p class="en">${esc(l.en)}</p></div></div>`).join('')}
        </div>`).join('')}
    </section>`).join('');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    :root { color-scheme: light dark; }
    body { font: 17px/1.5 -apple-system, sans-serif; margin: 0; padding: 20px 18px 40px; background: #fbf9f5; color: #1d1f24; }
    @media (prefers-color-scheme: dark) { body { background: #1c1e24; color: #eceef2; } .en, .note, .rom { color: #9aa0ab !important; } .conv { border-color: #333 !important; } mark { background: #5a4b12 !important; } }
    h1 { font-size: 44px; margin: 0; } .rom { color: #6b6f78; margin: 2px 0 14px; }
    h2 { font-size: 19px; margin: 22px 0 6px; } .note { color: #6b6f78; font-size: 15px; margin: 0 0 6px; }
    .ex { border-left: 3px solid #cd2e3a33; padding: 4px 10px; margin: 8px 0; }
    .ko { margin: 0; font-size: 18px; } .en { margin: 2px 0 0; color: #6b6f78; font-size: 15px; }
    mark { background: #fff1a8; color: inherit; border-radius: 3px; }
    .conv { border: 1px solid #e6e1d8; border-radius: 12px; padding: 8px 12px; margin: 10px 0; }
    .label { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: #cd2e3a; margin: 0 0 6px; }
    .line { display: flex; gap: 8px; margin: 6px 0; } .who { flex: none; width: 22px; height: 22px; border-radius: 50%; color: #fff; font-size: 12px; display: grid; place-items: center; margin-top: 3px; }
    .who.A { background: #0047a0; } .who.B { background: #cd2e3a; }
    a { display: block; margin-top: 26px; color: #0047a0; font-weight: 600; }
  </style></head><body>
    <h1>${esc(entry.lemma)}</h1><p class="rom">${esc(entry.rom)}${entry.pron ? ' · [' + esc(entry.pron) + ']' : ''}</p>
    ${senses}
    <a href="${APP_URL}#word=${entry.id}">Open in the app for word-by-word meanings →</a>
  </body></html>`;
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
  let entry = null;
  if (!data) {
    widget = buildMessage('Open the script in Scriptable and paste your DATA_URL and APP_URL at the top.');
  } else {
    entry = chooseEntry(data, new Date(), args.widgetParameter);
    widget = family.startsWith('accessory') ? buildLockScreen(entry, family) : buildHome(entry, family);
  }

  // Ask iOS to refresh in 3 minutes (iOS may wait longer to save battery).
  const next = new Date(Date.now() + SLOT_MINUTES * 60 * 1000);
  widget.refreshAfterDate = next;

  if (config.runsInWidget) {
    Script.setWidget(widget);
  } else if (entry) {
    // Running inside the Scriptable app (▶): show everything for the current word.
    const page = new WebView();
    await page.loadHTML(fullPageHtml(entry));
    await page.present(true);
  } else {
    await widget.presentMedium();
  }
  Script.complete();
}

await main();
