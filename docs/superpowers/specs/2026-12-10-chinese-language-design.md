# Chinese (Simplified) as a second meaning language — design

Agreed with the user on 2026-12-10.

## Why

To reach more users. A learner who reads Chinese but not English should be able to use the whole app
in Chinese. A half-English app would turn them away, so every part they see has to be in Chinese
before it is offered to them.

## Goals

- A language setting: English or 简体中文. It is asked on first launch and can be changed in Settings.
- In Chinese mode the app's own text, every word meaning and note, and the grammar points are in
  Chinese.
- Built so another language (Japanese, Vietnamese, Traditional Chinese…) is new files, not new code.
- Released in stages (the user picked A):
  - **Stage 1:** the app's text, all 10,731 meanings and notes, and all 110 grammar points.
  - **Stage 2:** the 42,936 example and conversation translations and the breakdown glosses, added
    batch by batch.

## Non-goals and anti-goals

- No online or machine translation at runtime. The app stays offline and free.
- English users must not download anything extra, and must not see anything change.
- In Chinese mode, never show English where a Chinese user is expected to read it. Until stage 2
  fills in a sentence, show the Korean alone (with Play) rather than the English.

## Approach (picked: separate files per language)

1. **Separate overlay files per language (chosen).** `data/zh/vocab.json`, `data/zh/grammar.json` and
   later `data/zh/lexicon.json`, keyed by ids (`w006:s1`). They are fetched only when Chinese is
   chosen. App text lives in one table per language. Coverage can be checked exactly.
2. Inline `gloss_zh` fields in the existing files. Rejected: it makes the 15–20 MB downloads bigger for
   everyone, and grows again with every language.
3. Translation on the fly from an online service. Rejected: no offline use, a cost per use, and
   unchecked quality for learners.

## How it works

- **Setting:** `settings.lang: 'en' | 'zh'`. When it is missing on first launch, a full-screen picker
  (English / 简体中文) appears before Home. Settings has a Language row.
- **App text:** `web/src/i18n.ts` exports `t(key, vars?)` with an `en` table and a `zh` table. Every
  user-visible string in `web/src/main.ts` goes through `t`. A test checks that both tables have the
  same keys.
- **Data overlay:** at load, when `lang` is `zh`, fetch `zh/vocab.json` and apply it to the entries
  in memory. `sense.gloss` and `note` are replaced, and the English is kept as `sense.glossEn` (and
  `noteEn`) so the quiz's synonym check (`conflicts`, which works on English words) still works. The
  quiz's own blocking of options with the same displayed text then also covers Chinese duplicates.
  Example and dialogue `en` becomes the Chinese text when there is one, otherwise `''`. The UI hides
  an empty translation.
- **Overlay shape (`data/zh/vocab.json`):**
  `{ "w006:s1": { "g": ["对不起", "抱歉"], "n": "正式的道歉……", "x": ["…", "…"], "d": [["…", "…"]] } }`.
  `x` holds the example translations in order and `d` the conversation lines; both are optional
  (stage 2).
- **Grammar overlay (`data/zh/grammar.json`):** per point id, the same fields as the English point
  (title, meaning, explain, forms[].when, examples[].en, the practice prompts), replaced field by field.
- **Questions that need a sentence translation** (whole-sentence quiz questions, listening-test
  dialogue questions, the writing `spell` example line) fall back to a word-meaning question, or skip
  the example line, when the Chinese is empty.
- **Breakdown glosses** (stage 2): translate the unique gloss strings in `data/lexicon.json` into
  `data/zh/lexicon.json` and swap them in. Until then, Chinese mode shows breakdown parts without a
  gloss.
- **Release gate:** the Chinese option shows on the first-launch picker and in Settings only once
  stage 1 coverage is 100%. Until then it can be reached for testing with `#lang=zh`.

## Translation work

- Drafted by Claude in batches (by unit range), written to `data/zh/vocab.json` with a merge tool.
- Checks: every sense covered, no Latin letters left in Chinese text (except names and abbreviations
  that are allowed), no two senses with the same Chinese gloss within one entry, and the existing
  tests.
- House style: Simplified Chinese, short dictionary-style meanings (like the English), mainland usage,
  gender-neutral (他们/对方 rather than guessing 他/她 when the Korean doesn't say).

## Left to the builder

The exact wording of the UI strings, batch sizes, and the internal layout of the i18n table.
