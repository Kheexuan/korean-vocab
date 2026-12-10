# Chinese stage 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a learner use the whole app in Simplified Chinese: the app's text, every meaning and note, unit titles and the grammar points.

**Architecture:** Chinese text lives in overlay files under `data/zh/`, keyed by ids, and is applied to the loaded data in memory only when `settings.lang === 'zh'`. App text goes through `t()` with one table per language. The quiz keeps the English glosses for its synonym check.

**Tech Stack:** Vite + TypeScript, vanilla DOM, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-10-chinese-language-design.md`

## Global Constraints

- Language ids: `'en' | 'zh'`. Setting: `progress.settings.lang`.
- Overlay files: `data/zh/vocab.json`, `data/zh/levels.json`, `data/zh/grammar.json`. These are copied to `web/public/zh/` by `npm run sync-data`.
- English users fetch nothing new and see nothing change.
- In zh mode, a missing sentence translation shows as nothing (never as English).
- Chinese is offered in the picker and in Settings only when `stage1Complete()` is true. Until then it's reachable with `#lang=zh`.
- Simplified Chinese, mainland usage, gender-neutral.

## Review Focus

- A whole-sentence quiz question in zh mode when the example has no Chinese: it must become a word-meaning question, not show empty options. (Task 2)
- Two different words whose Chinese glosses are identical must never be offered as options for each other. (Task 2, uses the display-text block)
- A first launch with old saved progress (no `lang`) must show the picker once, then never again. (Task 4)
- An offline phone that switches to Chinese: the zh files must be in the service worker cache after one online load. (Task 4)
- A listening-test dialogue item in zh mode with no Chinese for the reply line must not be built. (Task 2)

---

### Task 1: Overlay logic (`core/lang.ts`)

**Files:** Create `core/lang.ts` and `core/lang.test.ts`. Modify `core/types.ts` (add `glossEn?: string[]` and `noteEn?: string` to `Sense`).

**Interfaces (produces):**
- `type Lang = 'en' | 'zh'`
- `interface SenseZh { g: string[]; n?: string; x?: string[]; d?: string[][] }`
- `type VocabZh = Record<string, SenseZh>` (key `w006:s1`; entry-level notes use the key `w006`, as `{ n }`)
- `applyVocabOverlay(entries: Entry[], zh: VocabZh): void`. This mutates the entries in place: gloss → zh (keeping glossEn), note → zh (keeping noteEn), and each example/dialogue line `en` → zh or `''`.
- `applyLevelsOverlay(levels: Levels, zh: LevelsZh): void`, with `LevelsZh = { tiers: Record<string, {name; goal; curriculum?; milestones?: string[]}>, units: Record<string, {title; goal}> }`
- `applyGrammarOverlay(g: Grammar, zh: GrammarZh): void`, where `GrammarZh = Record<pointId, Partial<point fields>>` is merged deeply by array index.
- `vocabCoverage(entries, zh): { senses: number; missing: string[] }`

- [ ] Tests: the overlay replaces the gloss and keeps glossEn; a missing x leaves example.en === ''; coverage lists the missing keys.
- [ ] Implement and run `npx vitest run core/lang.test.ts`.

### Task 2: Quiz and tests in zh mode

**Files:** Modify `core/quiz.ts` (`conflicts` uses `sense.glossEn ?? sense.gloss`), `core/listentest.ts` (skip dialogue/phrase items whose needed `en` is ''), and the sentence mode in `web/src/main.ts` `nextQuestion` (fall back to `ko-en` when `context.en === ''`).

- [ ] Test in `core/lang.test.ts`: after the overlay with an identical zh gloss on two words, `buildQuestion` never offers one for the other.
- [ ] Test: the listening plan with empty `en` builds no dialogue items.

### Task 3: App text tables (`web/src/i18n.ts`)

**Files:** Create `web/src/i18n.ts` and `web/src/i18n.test.ts`. Modify `web/src/main.ts` (every visible string → `t('key')`).

**Interfaces:** `setLang(l: Lang)`, `lang(): Lang`, `t(key: keyof typeof en, vars?: Record<string, string | number>): string` (`{name}` substitution), `plural`-free (write sentences that need none). Dates use `Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-GB')`.

- [ ] Test: `zh` has exactly the keys of `en`, and no zh value is empty.

### Task 4: Setting, picker, loading, release gate

**Files:** Modify `core/srs.ts` (`settings.lang?: Lang`), `web/src/store.ts` (keep it), `web/src/main.ts` (`boot` fetches the zh overlays when lang is zh; a `renderLangPicker()` when `lang` is unset and Chinese is released; a Settings row; a `#lang=zh` route), `tools/sync-data.mjs` (copy `data/zh`), `web/public/sw.js` (the zh json files are treated like the other data; bump the cache to v5).

- [ ] Check in the browser: first launch → picker → Home in Chinese; Settings switch back → English.

### Task 5: Translation tools

**Files:** Create `tools/merge-zh.cjs <draft>` (a draft exports `{ senses: {key: SenseZh}, entries: {id: note} }`, merged into `data/zh/vocab.json` sorted by key) and `tools/check-zh.cjs` (coverage, Latin letters in zh text, duplicate zh glosses within one entry, gloss count > 0).

### Task 6: Translate (batches)

- [ ] `data/zh/levels.json`: tiers and the titles and goals of all 532 units.
- [ ] Meanings and notes, in batches of about 25 units, using `node tools/merge-zh.cjs`, then `node tools/check-zh.cjs`. Commit and push each batch after the tests pass.
- [ ] `data/zh/grammar.json`, all 110 points.

### Task 7: Release

- [ ] `stage1Complete()` returns true once coverage is full. Update the README and HANDOFF, and run the full tests, then commit and push.
