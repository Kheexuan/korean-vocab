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

function makeEnv(family: string, opts: { online: boolean; dataUrl: string; param?: string; cache?: Map<string, string> }) {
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
  const Script = { setWidget: (w: unknown) => { shown = w; }, complete: () => {} };
  const config = { widgetFamily: family, runsInWidget: true };
  const args = { widgetParameter: opts.param ?? null };
  const code = source.replace(/const DATA_URL = '[^']*';/, `const DATA_URL = '${opts.dataUrl}';`).replace(/const APP_URL = '[^']*';/, "const APP_URL = 'https://example.test/app/';");
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
  const run = new AsyncFunction('ListWidget', 'Color', 'Font', 'Request', 'FileManager', 'Script', 'config', 'args', code);
  return {
    run: () => run(ListWidget, Color, Font, Request, FileManager, Script, config, args),
    texts,
    widget: () => shown,
    cache,
  };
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
        // Lock Screen: word + meaning on line 1, then a Korean example and its translation.
        // It must be the same example the home-screen widgets show first.
        expect(env.texts).toHaveLength(3);
        expect(env.texts[1]).toBe(entry.senses[0].examples[0].ko);
        expect(env.texts[2]).toBe(entry.senses[0].examples[0].en);
      }
      if (['medium', 'large', 'extraLarge'].includes(family)) {
        expect(joined).toContain(entry.senses[0].gloss[0]);
        expect(joined).toContain(entry.senses[0].examples[0].ko);
        expect(joined).toContain(entry.senses[0].examples[0].en);
      }
    });
  }

  it('large widget shows every meaning (up to 3) with an example', async () => {
    // Find an hour whose word has 3+ meanings, then freeze time there.
    const base = new Date();
    let date = base;
    for (let h = 0; h < 2000; h++) {
      date = new Date(base.getTime() + h * 3600_000);
      if (pickWord(vocab.entries, date).senses.length >= 3) break;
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
      for (const s of entry.senses.slice(0, 3)) {
        expect(env.texts.some((t) => t.includes(s.gloss[0]))).toBe(true);
        expect(env.texts).toContain(s.examples[0].ko);
      }
    } finally {
      globalThis.Date = RealDate;
      Date.now = realNow;
    }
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
