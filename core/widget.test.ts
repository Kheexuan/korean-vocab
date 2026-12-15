// Runs scriptable/VocabWidget.js against a fake Scriptable environment, so the widget
// can be checked on Windows. Confirms every widget size renders, the text includes the
// word / meanings / examples, and it picks the same word as the app.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pickWord } from './pick';
import type { Vocab } from './types';

const source = readFileSync(new URL('../scriptable/VocabWidget.js', import.meta.url), 'utf8');
const vocab: Vocab = JSON.parse(readFileSync(new URL('../data/vocab.json', import.meta.url), 'utf8'));

interface Node { kind: string; text?: string; children: Node[] }

function makeEnv(family: string, opts: { online: boolean; dataUrl: string; param?: string; cache?: Map<string, string>; inApp?: boolean }) {
  let html = '';
  const texts: string[] = [];
  const cache = opts.cache ?? new Map<string, string>();
  let shown: any = null;
  class Stack {
    children: Node[] = [];
    addText(t: string) { texts.push(t); return { font: null, textColor: null, lineLimit: 0, minimumScaleFactor: 1, centerAlignText() {} }; }
    addStack() { return new Stack(); }
    addSpacer() {}
    layoutHorizontally() {}
    layoutVertically() {}
    bottomAlignContent() {}
    setPadding() {}
  }
  class ListWidget extends Stack {
    url = '';
    backgroundColor: unknown;
    refreshAfterDate: Date | null = null;
    async presentLarge() { shown = this; }
    async presentMedium() { shown = this; }
  }
  class Color { constructor(public hex: string) {} static dynamic(a: Color) { return a; } }
  const Font = { boldSystemFont: (n: number) => n, mediumSystemFont: (n: number) => n, systemFont: (n: number) => n };
  class Request {
    timeoutInterval = 0;
    constructor(public url: string) {}
    async loadJSON() {
      if (!opts.online) throw new Error('offline');
      return JSON.parse(JSON.stringify(vocab));
    }
  }
  const FileManager = {
    local: () => ({
      documentsDirectory: () => '/docs',
      joinPath: (a: string, b: string) => `${a}/${b}`,
      writeString: (p: string, s: string) => cache.set(p, s),
      readString: (p: string) => cache.get(p)!,
      fileExists: (p: string) => cache.has(p),
    }),
  };
  class WebView {
    async loadHTML(h: string) { html = h; }
    async present() {}
  }
  const Script = { setWidget: (w: unknown) => { shown = w; }, complete: () => {} };
  const config = { widgetFamily: family, runsInWidget: !opts.inApp };
  const args = { widgetParameter: opts.param ?? null };
  const code = source.replace(/const DATA_URL = '[^']*';/, `const DATA_URL = '${opts.dataUrl}';`).replace(/const APP_URL = '[^']*';/, "const APP_URL = 'https://example.test/app/';");
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
  const run = new AsyncFunction('ListWidget', 'Color', 'Font', 'Request', 'FileManager', 'Script', 'config', 'args', 'WebView', code);
  return {
    run: () => run(ListWidget, Color, Font, Request, FileManager, Script, config, args, WebView),
    html: () => html,
    texts,
    widget: () => shown,
    cache,
  };
}

function shortest(entry: Vocab['entries'][number]) {
  const pairs = entry.senses.flatMap((s) => s.examples.map((ex) => ({ s, ex })));
  return pairs.reduce((a, b) => (b.ex.ko.length < a.ex.ko.length ? b : a));
}

const URL_OK = 'https://example.test/app/vocab.json';
const FAMILIES = ['small', 'medium', 'large', 'extraLarge', 'accessoryRectangular', 'accessoryInline', 'accessoryCircular'];

describe('Scriptable widget', () => {
  for (const family of FAMILIES) {
    it(`renders the ${family} widget`, async () => {
      const env = makeEnv(family, { online: true, dataUrl: URL_OK });
      await env.run();
      const w = env.widget();
      expect(w).toBeTruthy();
      const entry = pickWord(vocab.entries, new Date());
      const joined = env.texts.join('\n');
      expect(joined).toContain(entry.lemma);
      expect(w.url).toBe(`https://example.test/app/#word=${entry.id}`);
      expect(w.refreshAfterDate.getTime()).toBeGreaterThan(Date.now());
      if (family === 'accessoryRectangular') {
        // Lock Screen: word + meaning on line 1, then the word's shortest example and its translation.
        const short = shortest(entry);
        expect(env.texts).toHaveLength(3);
        expect(env.texts[0]).toContain(short.s.gloss[0]);
        expect(env.texts[1]).toBe(short.ex.ko);
        expect(env.texts[2]).toBe(short.ex.en);
      }
      if (family === 'medium') {
        // Shows the same sentence as the Lock Screen.
        expect(joined).toContain(entry.senses[0].gloss[0]);
        expect(env.texts).toContain(shortest(entry).ex.ko);
        expect(env.texts).toContain(shortest(entry).ex.en);
      }
      if (family === 'large' || family === 'extraLarge') {
        // Every meaning and every example, so the Lock Screen sentence is always here too.
        for (const s of entry.senses) {
          expect(joined).toContain(s.gloss[0]);
          for (const ex of s.examples) {
            expect(env.texts).toContain(ex.ko);
            expect(env.texts).toContain(ex.en);
          }
        }
      }
    });
  }

  it('large widget shows every meaning and every example, even for 4-meaning words', async () => {
    // Find an hour whose word has 3+ meanings, then freeze time there.
    const base = new Date();
    let date = base;
    for (let h = 0; h < 200_000; h++) {
      date = new Date(base.getTime() + h * 180_000); // step one 3-minute slot
      if (pickWord(vocab.entries, date).senses.length >= 4) break;
    }
    const realNow = Date.now;
    const RealDate = Date;
    globalThis.Date = class extends RealDate {
      constructor(...a: any[]) { super(...(a.length ? a : [date.getTime()]) as []); }
      static now() { return date.getTime(); }
    } as DateConstructor;
    try {
      const env = makeEnv('large', { online: true, dataUrl: URL_OK });
      await env.run();
      const entry = pickWord(vocab.entries, date);
      expect(entry.senses.length).toBeGreaterThanOrEqual(4);
      for (const s of entry.senses) {
        expect(env.texts.some((t) => t.includes(s.gloss[0]))).toBe(true);
        for (const ex of s.examples) expect(env.texts).toContain(ex.ko);
      }
    } finally {
      globalThis.Date = RealDate;
      Date.now = realNow;
    }
  }, 30_000); // the search for a 4-meaning hour starts from now, so its length varies

  it('▶ in Scriptable shows every meaning, example and conversation line', async () => {
    const env = makeEnv('large', { online: true, dataUrl: URL_OK, inApp: true });
    await env.run();
    const page = env.html();
    const entry = pickWord(vocab.entries, new Date());
    const plain = page.replace(/<\/?mark>/g, '');
    // The page escapes HTML, so quotes in a sentence (할머니께 "먹어요" 대신 …) appear as &quot;. The word shown
    // depends on the time, so an unescaped check only failed when such a word came up.
    const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    for (const s of entry.senses) {
      expect(plain).toContain(esc(s.gloss[0]));
      for (const ex of s.examples) expect(plain).toContain(esc(ex.ko));
      for (const d of s.dialogues ?? []) for (const l of d.lines) expect(plain).toContain(esc(l.ko));
    }
    expect(page).toContain(`#word=${entry.id}`);
  });

  it('uses the saved copy when offline', async () => {
    const first = makeEnv('medium', { online: true, dataUrl: URL_OK });
    await first.run();
    const offline = makeEnv('medium', { online: false, dataUrl: URL_OK, cache: first.cache });
    await offline.run();
    expect(offline.texts.join('\n')).toContain(pickWord(vocab.entries, new Date()).lemma);
  });

  it('shows setup instructions before the address is filled in', async () => {
    const env = makeEnv('medium', { online: true, dataUrl: 'https://YOUR-GITHUB-NAME.github.io/korean-vocab/vocab.json' });
    await env.run();
    expect(env.texts.join(' ')).toMatch(/paste your DATA_URL/);
  });

  it('can be limited to chosen units with the widget parameter', async () => {
    const env = makeEnv('small', { online: true, dataUrl: URL_OK, param: '5' });
    await env.run();
    const unit5 = vocab.entries.filter((e) => e.unit === 5).map((e) => e.lemma);
    expect(unit5.some((l) => env.texts.some((t) => t.startsWith(l)))).toBe(true);
  });
});
