# Learn Chinese: a second course in the app

Date: 2026-12-10 · Status: draft for approval

## Why

The app teaches Korean only. The owner wants learners to be able to switch the language they are
learning, starting with Mandarin Chinese, to reach more users. The course format is the same:
units of about 20 words, a word page with examples and a conversation, word-by-word breakdown,
quizzes, the listening and writing tests, grammar notes with practice, and spaced review. Only
the content and a few language-specific helpers change.

## Goals

- A **"Learning"** choice: 한국어 (Korean) or 中文 (Chinese). Ask on first launch together with
  the existing meaning-language question; change it any time in Settings.
- A Chinese course built on the official **HSK 3.0 (2021) word list**: 9 levels, 11,092 words,
  shown as tiers HSK 1, HSK 2, … HSK 6, HSK 7–9. Released one level at a time, starting with
  **HSK 1 (500 words, about 25 units)** and its first grammar points.
- Every Chinese word gets what Korean words have: meanings in English, part of speech,
  **pinyin with tone marks**, a note where useful, 2 example sentences and 1 short A/B
  conversation per meaning, and a word-by-word breakdown (each word with pinyin and meaning,
  grammar words like 了 / 的 / 吗 linked to grammar notes).
- **Pinyin under every Chinese sentence** (examples, conversation lines, grammar examples),
  with a Settings switch to hide it.
- Each course keeps **its own progress** (learned words, review schedule, streak days, tests,
  grammar, saved texts). Switching never touches the other course's progress.
- Korean learners see no change unless they switch.

## Non-goals (this release)

- Traditional characters, Cantonese, handwriting or stroke order, tone-drill exercises.
- Chinese meanings for the Chinese course (meanings are English only; the app text can still be
  shown in Chinese).
- HSK 2–9 content (added later in batches, same as Korean tiers were).
- The Scriptable home-screen widget stays Korean.
- A third course. The work should make one easy later, but no general "course store".

## Anti-goals (failure even if it works)

- Korean progress lost, mixed with Chinese progress, or reset by switching.
- Korean loading or quizzes getting slower or breaking.
- Chinese sentences that read like translated Korean: Korean names, Korean places, won,
  Korean customs. They must be natural Mainland Putonghua set in everyday Chinese life.

## Approaches considered

1. **New HSK-based course, released level by level (chosen).** New word list, new sentences
   written for Chinese learners, new grammar. Most work, but the result is a real Chinese course.
2. **Reuse the 42,936 Chinese sentence translations** already made for the Korean course.
   Rejected: they are translations of Korean (Korean names, 전세, won), follow Korean course
   order, and would feel like a Korean course in disguise.
3. **Import an open Chinese dictionary** (e.g. CC-CEDICT) for words and meanings. Rejected as
   the content source: share-alike licence terms would spread to our data, and it has no
   learner sentences. May be read as a reference while drafting; nothing copied.

## How it works (decided)

### Course data

- Korean stays exactly where it is (`data/vocab.json` etc.), so the widget and old links keep
  working.
- Chinese lives in `data/courses/zh/`: `vocab.json`, `levels.json`, `grammar.json`,
  `breakdown.json`, `lexicon.json`. Same shapes as Korean (types in `core/types.ts`), copied to
  `web/public/courses/zh/` by `tools/sync-data.mjs`, cached by the service worker, and fetched
  only when the Chinese course is chosen.
- Field names stay as they are to avoid a large rename: `ko` holds the sentence in the language
  being learned, `rom` holds pinyin. A comment in `core/types.ts` says so. New optional fields:
  `Example.rom` and `DialogueLine.rom` (sentence pinyin), and `Part.r` (pinyin of one breakdown
  word). `SpeechLevel` gains `'neutral'` for Chinese sentences; neutral shows no level chip.
- Entry ids: `z001`, `z002` … so they can never collide with Korean `w…` ids.
- `levels.json` tiers use `topik` for the exam label ("HSK 1"); renaming that field is left out.
- Grammar sets (the "Set 1 · …" groups, now hard-coded in `main.ts`) move into `grammar.json`
  as `sets: [{ name, from, to }]` for both courses.

### A course description in code

One object per course (`core/course.ts`) holds everything the app needs to know that differs:

| | Korean | Chinese |
|---|---|---|
| id, data path | `ko`, `./` | `zh`, `./courses/zh/` |
| speech language | `ko` (voices starting with ko) | `zh-CN` (voices starting with zh, prefer zh-CN) |
| home heading | 오늘의 한국어 | 今天的中文 |
| romanization name | romanization | pinyin |
| speech-level chips, hanja chip, `pron` | yes | no |
| typed-answer check | Hangul (existing) | characters, or pinyin with/without tones |
| reader text splitter | existing Korean analyser | longest match over the course lexicon |
| sample texts, voice test lines, placeholders | Korean | Chinese |
| meaning languages offered | English, Chinese | English |

`main.ts` reads these instead of hard-coding Korean. Every UI string that names Korean
("10 questions typed in Korean", "No Korean voice found") gets a language name filled in
(`{language}`), translated as usual in `i18n-zh.ts`.

### Progress per course

- IndexedDB key `progress` stays the Korean course (existing users keep everything).
  The Chinese course uses key `progress:zh`.
- Which course is open is saved in `localStorage` (`course`), next to the meaning language.
- Settings that are about the device or the person (meaning language, app text language, daily
  goal number, pinyin on/off) are app-wide; voice and speech rate are per course. **Builder's call** how
  to store this, as long as switching courses keeps both.
- Backup export includes `course`; importing a Chinese file while in Korean (or the reverse)
  says which course it belongs to and does not overwrite.
- Saved Reader texts and the Reader's draft text are per course.

### Chinese-specific helpers

- **Pinyin answers.** Typing practice and the writing test accept the characters, or pinyin with
  tone marks, tone numbers (`ni3hao3`) or no tones; no tones counts as right but shows the
  toned pinyin. Spaces and capital letters are ignored.
- **Breakdown builder** (`tools/zh-breakdown.cjs`): splits each Chinese sentence by longest
  match over `lexicon.json` (word → pinyin, meaning, optional entry id and grammar tag), with
  per-sentence overrides for ambiguous splits. Like `breakdown.py --todo`, it lists every piece
  it cannot match and refuses to write until there are none.
- **Validator** for the Chinese course: every example contains its `form`; every sentence has
  pinyin; pinyin uses tone marks and matches the characters' syllable count; no duplicate
  sentences; no Hangul anywhere in the Chinese course; English is gender-neutral unless the
  Chinese is gendered.
- **Reader**: Chinese text has no spaces, so it is split with the same longest-match lexicon;
  each piece links to its entry. No ending-guess rules.
- **Voices**: Chinese voices (Tingting, Meijia, Lili …) ranked like Korean ones; the voice
  help text names the Chinese voice to download on iPhone.
- **Listening test**: same plan. Sound-alike word distractors use pinyin (same syllables,
  different tones) instead of Hangul jamo distance.

### Switching UI

- First launch: after the meaning-language picker, "What do you want to learn?" with 한국어 /
  中文 cards. Existing users are not asked; they find "Learning" at the top of Settings.
- Settings row "Learning · 学习" shows the current course; picking the other one saves and
  reloads into that course.
- Home shows the course heading; the Words tab tier tabs read HSK 1 … in Chinese.
- `#course=zh` / `#course=ko` in the address switches directly (for testing and links).

### Content workflow (Chinese)

- Same batch rhythm as Korean: 100 words (5 units) per batch, drafted, checked, merged, tested,
  committed and pushed.
- A style guide `docs/zh-course-style.md`: Simplified characters; standard Mainland
  Putonghua; 你 by default and 您 where polite; pinyin with tone marks, words joined
  (`péngyou`, `xǐhuan`), neutral tone unmarked, 一/不 written with their base tone; Chinese
  names (小王, 李明, 张老师); places in China; prices in 元/块; English gender-neutral.
- HSK 1 grammar for this release (about 10 points): 是, 吗 / 呢 questions, 不 / 没 negation,
  的, 了 (completed action), 在 (location and in-progress), measure words 个 / 本 / 杯 …,
  question words (什么 / 谁 / 哪儿 / 几 / 多少), 也 / 都, 想 / 要 / 会 / 能.
- All content is a draft: no native review yet. The app says nothing about that (same as Korean).

## Release gate

The Chinese option appears only when HSK 1 is complete (500 words, every check and test
passing). Until then the course can be opened with `#course=zh` for testing.

## Calls made after the builder check (mine, for the owner to check)

- **Word list source.** Fetch a public copy of the official HSK 3.0 list (GF0025-2021) and
  check it against a second copy; keep it in `tools/hsk/hsk30.tsv` with its source noted.
  Variant pairs (爸爸｜爸) become one entry with the short one in `forms`; a word listed under
  two parts of speech becomes one entry with two meanings. So the course has *about* 500 HSK 1
  entries; the release gate is "every HSK 1 row covered", not exactly 500.
- **Pinyin checker.** The tools may use `pinyin-pro` (MIT licence) as a dev-only dependency to
  cross-check drafted pinyin, with an accepted-exceptions file like `rom-accepted.json`. It is
  never shipped in the app, and drafted pinyin is still written by hand.
- **Chinese lexicon and breakdown shape.** Each breakdown word is one piece:
  `{ w: "朋友", p: [{ f: "朋友", g: "friend", r: "péngyou", id: "z123" }] }`. The Chinese
  `lexicon.json` is `{ words: { "朋友": { r, g, id? } }, context: { "<sentence key>": [split…] } }`.
  Grammar words link through the existing `tagMatches` on `f` and `g` (a grammar point's tags
  list e.g. `{ f: "了", g: "completed action" }`), so `core/grammar.ts` needs no course logic.
- **Daily goal and streak are per course.** Each course's progress has its own days, so
  learning Chinese does not fill Korean's goal or streak. The goal *number* is app-wide.

## Left to the builder

- Exact unit topics within HSK 1 (group the 500 words into ~25 everyday-topic units).
- Storage layout for app-wide vs per-course settings.
- How pinyin under sentences is styled (smaller, grey, under the characters).
- Whether to number tiers HSK 1–6 and 7–9 now or add later tiers only when they get content
  (recommended: only list tiers that have words).
