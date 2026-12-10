# Chinese Course Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let learners switch the language they learn between Korean and Chinese, and ship an HSK 1 Chinese course.

**Architecture:** A course description object (`core/course.ts`) carries everything that differs per language; `main.ts` reads it instead of hard-coding Korean. Chinese data lives in `data/courses/zh/` in the same shapes as Korean, with each course's progress saved under its own IndexedDB key. Chinese-only helpers (pinyin answer checks, longest-match splitting) sit in `core/pinyin.ts` and `core/zhsplit.ts`.

**Tech Stack:** Vite + TypeScript PWA, vanilla DOM, Vitest, Node tools (.cjs/.mjs), `pinyin-pro` (dev-only, tools only).

**Spec:** `docs/superpowers/specs/2026-12-10-chinese-course-design.md`

## Global Constraints

- Korean data stays at `data/*.json`; Chinese at `data/courses/zh/{vocab,levels,grammar,breakdown,lexicon}.json`.
- IndexedDB key `progress` = Korean (unchanged); `progress:zh` = Chinese. Open course in `localStorage['course']` (`'ko' | 'zh'`, default `'ko'`).
- Chinese entry ids `z001`…; `ko` field holds the learned-language sentence, `rom` holds pinyin.
- App-wide settings: `lang`, `dailyGoal`, `pinyin`. Per-course: everything else (voice, rate, quizSize, listening, writing, scopes).
- Chinese meanings are English only; the meaning-language overlay is never applied to the Chinese course.
- No Hangul anywhere in Chinese course data. Simplified characters, pinyin with tone marks.
- `pinyin-pro` must never be imported from `core/` or `web/`.
- Every task ends with `npx vitest run` passing (about 7 minutes; run in background) before commit; commit and push to main.
- Chinese course is not offered in pickers until every HSK 1 row is covered (`#course=zh` works before that).

## Review Focus

1. Existing user upgrades: has `progress` with `lang` set, no `course` in localStorage → opens Korean, no picker, nothing lost.
2. Switching to Chinese then back to Korean → Korean learned words, streak and settings identical.
3. Importing a Korean backup while in the Chinese course → refused with a message naming Korean; nothing overwritten.
4. Typed answer `nihao`, `ni3hao3`, `nǐ hǎo`, `你好` for 你好 → all right; `ni2hao3` → wrong.
5. Chinese course with app text set to 简体中文 → meanings still English, no crash from the missing overlay.

---

### Task 1: Course description and types

**Files:**
- Create: `core/course.ts`, `core/course.test.ts`
- Modify: `core/types.ts`

**Interfaces:**
- Produces: `type CourseId = 'ko' | 'zh'`; `interface Course { id; name; nativeName; speechLang: string; voicePrefix: string; dataPath: string; heading: string; romName: string; speechLevels: boolean; hanja: boolean; meaningLangs: Lang[]; sample: string; voiceTest: string[]; placeholder: string; storeKey: string }`; `COURSES: Record<CourseId, Course>`; `courseFromStorage(raw: string | null): CourseId`.
- Types: `SpeechLevel` adds `'neutral'`; optional `Example.rom`, `DialogueLine.rom`; `Part` (in `core/reader.ts`) adds optional `r`.

- [ ] Test `course.test.ts`: `COURSES.ko.dataPath === './'`, `COURSES.zh.dataPath === './courses/zh/'`, `COURSES.ko.storeKey === 'progress'`, `COURSES.zh.storeKey === 'progress:zh'`, `COURSES.zh.meaningLangs` equals `['en']`, `courseFromStorage(null) === 'ko'`, `courseFromStorage('zh') === 'zh'`, `courseFromStorage('fr') === 'ko'`.
- [ ] Run, see it fail; implement; run, pass. Values: ko heading `오늘의 한국어`, zh heading `今天的中文`; ko speechLang `ko-KR`, zh `zh-CN`; voicePrefix `ko` / `zh`.
- [ ] Commit "Course description for Korean and Chinese".

### Task 2: Per-course progress

**Files:** Modify `web/src/store.ts`, `core/srs.ts`; Create `web/src/store.test.ts`

**Interfaces:**
- Consumes: `Course.storeKey`.
- Produces: `loadProgress(key = 'progress')`, `saveProgress(p, key = 'progress')`; `APP_WIDE = ['lang','dailyGoal','pinyin'] as const`; `withAppWide(course: Progress, korean: Progress): Progress` (copies app-wide settings from the Korean record); `appWidePart(p: Progress): Partial<Progress['settings']>`; `importCheck(raw: unknown, course: CourseId): 'ok' | CourseId` (a file's `course` field, default `'ko'`). Exported backups get `course`. `settings.pinyin?: boolean` added.

- [ ] Tests: `withAppWide` takes `lang`, `dailyGoal`, `pinyin` from Korean and keeps Chinese `voice`; `importCheck({version:1,cards:{}}, 'zh') === 'ko'`; `importCheck({version:1,cards:{},course:'zh'}, 'zh') === 'ok'`.
- [ ] Implement. In the Chinese course, `commit()` saves the Chinese record and writes changed app-wide settings into the Korean record.
- [ ] Tests pass; commit.

### Task 3: Pinyin answers and Chinese listening helpers

**Files:** Create `core/pinyin.ts`, `core/pinyin.test.ts`; Modify `core/quiz.ts`, `core/listentest.ts`

**Interfaces:**
- Produces: `normaliseHan(text): string` (Han characters only); `pinyinPlain(p): string` (lowercase, no tones, no spaces/apostrophes); `pinyinNumbered(p): string` (`nǐ hǎo` → `ni3hao3`, neutral tone 5 omitted); `checkTypedZh(typed, entry): 'right' | 'toneless' | 'wrong'`; `setCourseScript(c: CourseId)` in quiz.ts so `checkTyped`, `checkDictation`, `checkPhrase`, `typeable`, `buildWordItem` use Han characters and pinyin keys in Chinese (sound key = `pinyinPlain`).
- [ ] Tests: Review Focus 4 values (`toneless` for `nihao`, `right` for the others, `wrong` for `ni2hao3`); `normaliseHan('你好！ a')==='你好'`; `pinyinNumbered('péngyou')==='peng2you'`; Chinese `typeable('我很好。')` true (3 characters is below min → use min 3, max 12 for Chinese); Chinese `checkPhrase('我很好','我很好。').verdict==='right'`. Existing Korean tests unchanged.
- [ ] Implement, pass, commit.

### Task 4: Chinese Reader splitting

**Files:** Create `core/zhsplit.ts`, `core/zhsplit.test.ts`; Modify `core/reader.ts` (export `analyseFor(course, text, index)`)

**Interfaces:**
- Produces: `splitZh(text: string, words: Set<string>, maxLen = 6): string[]` (longest match left to right; unknown Han character alone; non-Han runs kept whole); `analyseZh(text, index): Token[]`, where index surfaces come from entry lemmas/forms and breakdown words.
- [ ] Tests: `splitZh('我喜欢喝咖啡。', new Set(['我','喜欢','喝','咖啡']))` → `['我','喜欢','喝','咖啡','。']`; unknown `'猫'` stays one token with no ids.
- [ ] Implement, pass, commit.

### Task 5: App wiring

**Files:** Modify `web/src/main.ts`, `web/src/voice.ts`, `web/src/i18n-zh.ts`, `web/src/style.css`, `data/grammar.json` (add `sets`), `tools/sync-data.mjs`, `web/public/sw.js`

- [ ] `voice.ts`: `setVoiceLang(prefix, bcp47)`; `koreanVoices` → `courseVoices`; Chinese ranking boosts `tingting|meijia|lili|yu-shu|shanshan`.
- [ ] Boot: read course (localStorage, or `#course=xx` which saves and reloads), fetch from `course.dataPath`, load progress by `storeKey` (+ Korean record for app-wide settings), skip meaning overlays when the course is Chinese.
- [ ] First launch: language picker, then course picker ("What do you want to learn? · 你想学什么？" with 한국어 / 中文) only when `OFFERED_COURSES.length > 1` and nothing is stored. Settings: "Learning · 学习" row at top.
- [ ] Hide speech-level chips for `neutral`, hanja chip and `pron` when the course says so; show `rom` under sentences when `settings.pinyin !== false` in Chinese (class `.py`); Settings switch "Show pinyin".
- [ ] Replace Korean-naming strings with `{language}` versions and add the Chinese table entries; i18n test stays green. Grammar sets read from `grammar.sets`.
- [ ] `sync-data` copies `data/courses/zh/*.json` to `web/public/courses/zh/`; `.gitignore` adds `web/public/courses/`; cache name `korean-vocab-v6` in sw.js and main.ts.
- [ ] Browser check with a 1-unit sample course: switch, quiz, word page, back to Korean (Review Focus 1, 2, 5). Commit.

### Task 6: Chinese content tools

**Files:** Create `tools/zh-course/add-batch.cjs`, `tools/zh-course/breakdown.cjs`, `tools/zh-course/validate.cjs`, `tools/zh-course/pinyin-check.cjs`, `tools/zh-course/pinyin-accepted.json`, `tools/hsk/hsk30-1.tsv`, `docs/zh-course-style.md`, `core/zhcourse.test.ts`

- [ ] `npm i -D pinyin-pro`.
- [ ] `add-batch.cjs <draft.json>`: draft = `{units:[{id,title,goal}], entries:[{lemma,pos,rom,forms?,note?,senses:[{gloss,note?,examples:[{ko,rom,en,form}],dialogues:[{lines:[{s,ko,rom,en}],form}]}]}]}` → appends to vocab/levels with ids `z###`, `tier: 'hsk1'`, level `neutral`, `review: 'draft'`. Re-runnable (same lemma keeps its id).
- [ ] `breakdown.cjs [--todo]`: splits every sentence with `splitZh` over `lexicon.words` plus entry lemmas/forms, uses `lexicon.context` overrides, writes `breakdown.json` with `{f,g,r,id?}` parts; `--todo` lists unmatched pieces first and writes nothing while any remain.
- [ ] `validate.cjs`: form in sentence; pinyin present; pinyin syllable count equals Han character count (erhua 儿 accepted); no Hangul; no duplicate sentences; he/she English only with 他/她 in the Chinese.
- [ ] `pinyin-check.cjs`: compares drafted pinyin with `pinyin-pro` output (tone sandhi ignored, 一/不 base tone); differences not in `pinyin-accepted.json` are listed.
- [ ] `zhcourse.test.ts`: when `data/courses/zh/vocab.json` exists — every sense has 2 examples and 1 dialogue, every sentence has a breakdown, every HSK 1 row in `tools/hsk/hsk30-1.tsv` is an entry lemma or form.
- [ ] HSK list: fetch two public copies of the HSK 3.0 level 1 list, diff, save the agreed list with sources in the file header.
- [ ] Commit.

### Task 7: HSK 1 content

- [ ] Group the HSK 1 list into ~25 topic units; write `levels.json` tier `hsk1` (name "HSK 1", topik "HSK 1", targetWords = row count).
- [ ] Draft in 100-word batches (parallel subagents allowed, each with the style guide); per batch: add-batch, validate, pinyin-check, breakdown --todo → lexicon, breakdown, tests, commit, push.
- [ ] Grammar: 10 HSK 1 points in `data/courses/zh/grammar.json` with `sets`, tags matching breakdown parts.

### Task 8: Release

- [ ] Add `'zh'` to `OFFERED_COURSES`; README, HANDOFF, memory; full tests; browser check; commit, push, verify deploy.
