# Handoff — where things stand (2026-11-28)

Read this first when starting new work on Korean Daily Words. The README has setup and commands.

## Current state

- **Live:** https://kheexuan.github.io/korean-vocab/ (GitHub `Kheexuan/korean-vocab`, branch `main`). Every push deploys through GitHub Actions in about 1 minute.
- **Content:** the Beginner tier is complete: 1,835 words in 92 units, 1,927 meanings, 3,854 example sentences, 1,927 short conversations, and a word-by-word breakdown of every sentence (7,718 sentences).
- **Quality:** all checks pass (`npm run validate`, `py tools/check_morph.py`, `npm test`, 24 tests). A full read-through review was done (70 fixes). Every entry is still `"review": "draft"` because no native Korean speaker has checked it yet.
- **Widget:** `scriptable/VocabWidget.js` is current. It hasn't changed since the user last pasted it into Scriptable.

## Features already built

- PWA (Vite + TypeScript, vanilla DOM), offline via a service worker.
- Home, Words (fold-out units, search, filter), word page, quiz and Settings tabs.
- Mark-as-learned. The quiz only uses learned words and runs on FSRS spaced repetition (ts-fsrs). Conversation examples unlock once a word is learned.
- Words with the same spelling but different meanings are kept apart (numbered and linked), and quiz distractors never include another correct answer.
- Pronunciation uses the Web Speech API. Voice and speed are set in Settings; iPhone Enhanced/Premium voices are recommended.
- Scriptable widget: home screen sizes and the Lock Screen. It picks a new word every 3 minutes; tapping it opens the word in the app.

## How to add or change words

- **New units:** write a draft file (format at the top of `tools/add-batch.cjs`), then run:
  1. `node tools/add-batch.cjs draft.cjs`
  2. `node tools/validate.mjs`
  3. `py tools/check_morph.py`
  4. `PYTHONIOENCODING=utf-8 py tools/breakdown.py --todo`
  5. Write the missing meanings to a small lexicon file and run `node tools/merge-lexicon.cjs file.cjs`.
  6. `py tools/breakdown.py`
  7. `npx vitest run`
  8. Commit and push.
- **Corrections to existing entries:** list them as `[entryId, find, replace]` or `[entryId, {set: 'path', value}]` in a file, run `node tools/apply-fixes.cjs fixes.cjs`, then rebuild the breakdown.
- **Content lint:** `node tools/lint-content.mjs` flags speech-level, punctuation and pronoun issues. Add `--all` to list he/she sentences.
- Check that the tests pass **before** committing.
- **House style:**
  - British English in new content.
  - Keep English gender-neutral unless the Korean word is gendered. Names, 조카 and job titles are not gendered.
  - Two examples and one A/B conversation per meaning.
  - Mark examples whose word form the analyser splits oddly as `compound: true`.
- **Before drafting new words:** check them against the existing lemmas so nothing is added twice.

## Possible next steps

1. **Native-speaker review:** have a Korean speaker check the sentences, then set `"review": "approved"`. The app shows the approved count in Settings.
2. **Intermediate tier:** the target is 5,690 words (TOPIK 3–4), with milestones already in `data/levels.json`. Same batch pipeline, starting at unit 93.
3. **Reader feature (Kimchi Reader–style):** entries already store dictionary forms and conjugated `forms`, and the progress export includes `known` word ids, so pasted text can be highlighted as known or unknown.
4. **Small tidy-ups:** British and American spelling are mixed in units 1–45 (Mom/Mum, color/colour, movie/film).
5. **Later:** a native App Store app (Expo) that reuses `data/` and `core/`, once paying for the Apple developer account is worth it.

## Things to know

- Kiwi (kiwipiepy 0.25.1, Python 3.14 via `py`) is used for the morphology check and the breakdown. When it mis-splits a sentence, add an override in `data/lexicon.json`: `words` for a single word or `context` for one sentence.
- The 4 validator warnings that remain are known and harmless: w008, w022, w489 and w519.
- Draft batch files lived in a temporary scratchpad and are gone. `data/vocab.json` is the source of truth.
