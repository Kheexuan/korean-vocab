# Handoff — where things stand (2026-11-28)

Read this first when starting new work on Korean Daily Words. The README has setup and commands.

## Current state

- **Live:** https://kheexuan.github.io/korean-vocab/ (GitHub `Kheexuan/korean-vocab`, branch `main`). Every push deploys through GitHub Actions in about 1 minute.
- **Content:** the Beginner tier is complete: 1,835 words in 92 units, 1,927 meanings, 3,854 example sentences, 1,927 short conversations, and a word-by-word breakdown of every sentence.
- **Intermediate tier started:** units 93–285 (3,855 words, from life events & memories to core everyday words that were still missing, words for discussing ideas and plans, everyday food, household and town words, and from unit 168 work life: office, company dinners & drinks, getting work done, meetings & proposals, numbers & money, companies & customers, teamwork & online work, family occasions, in-laws, fitness, driving, housing, then everyday food, eating out, school and online words and everyday bits that were still missing, adverbs, and words for ideas, character and situations, society and the news, films and music, notices and paperwork, household fixtures, places in Korea, animals, body and symptoms, clothes, time words, jobs, the kitchen, devices, sport and household bills, plus verbs and describing words common in TOPIK 3–4, nature, and abstract nouns for values, motivation, turning points and character, ways of talking, campus life, money and online shopping, emergencies and relationships, history and science, economy and politics, arts and music, media and beauty, studying abroad, then everyday things, people, places and verbs that the example sentences used most without an entry, plus food and taste, work and study, describing words, verbs and colours, home life, Korean dishes, health and paperwork, study and work, appearance, travel and more verbs, food and drink, little things at home, study and admin, places and nature, leisure, work and society, time and manner words, food, people and places, things, society words, verbs, work and study, home, places and events, society and media, describing words, abstract words, verbs and adverbs, arts and media, food and home, nature and science). Total now 5,790 words (with Expert), 5,886 meanings, 23,555 sentences with breakdowns — past the 3,316-word milestone (about 90% of everyday speech familiar, an estimate). Units 138–168 were chosen by counting the most frequent words the example sentences used without an entry; units 169–285 reached the 5,690-word target (work meetings and small talk at company dinners), which completes the Intermediate list. **Expert tier started 2026-12-02:** units 286–290 (100 words, TOPIK 5–6: argument and debate, politics and law, the economy, research and abstract ideas, presentations and formal verbs; set `tier: 'expert'`). Next Expert batch starts at unit 291; the user asked for 100 at a time, then wait. Before drafting, check candidates against existing lemmas AND their `forms` (이런/저런/그렇게 are forms of 이렇다/저렇다/그렇다; 뵈다 = 뵙다; 갖다 = 가지다).
- **Quality:** all checks pass (`npm run validate`, `py tools/check_morph.py`, `npm test`, 46 tests). A full read-through review was done (70 fixes). Every entry is still `"review": "draft"` because no native Korean speaker has checked it yet.
- **Widget:** `scriptable/VocabWidget.js` is current. It hasn't changed since the user last pasted it into Scriptable.

## Features already built

- PWA (Vite + TypeScript, vanilla DOM), offline via a service worker.
- Home, Words (fold-out units, search, filter), word page, quiz and Settings tabs.
- Mark-as-learned. The quiz only uses learned words and runs on FSRS spaced repetition (ts-fsrs). Conversation examples unlock once a word is learned.
- Words with the same spelling but different meanings are kept apart (numbered and linked), and quiz distractors never include another correct answer.
- Pronunciation uses the Web Speech API. Voice and speed are set in Settings; iPhone Enhanced/Premium voices are recommended.
- Scriptable widget: home screen sizes and the Lock Screen. It picks a new word every 3 minutes; tapping it opens the word in the app.
- Reader tab (`core/reader.ts`): paste Korean text and each word is coloured learned / to learn / not in the app, with a tap-to-see sheet and a "words to learn" list. Matching uses exact word shapes from the examples and breakdown first, then particle stripping, then ending rules (marked as guesses, dotted underline).
- Grammar tab (trial, 2026-11-30; design in `docs/superpowers/specs/2026-11-30-grammar-trial-design.md`): 50 points in `data/grammar.json` (sets 2–5 added 2026-12-02; the list shows sets of 10 via `GRAMMAR_SETS` in `web/src/main.ts`), logic in `core/grammar.ts`. Each point has a note, forms, hand-written examples, real app sentences (found through the breakdown tags, learned words first), and 10 practice questions (5 understand, 5 make: fill-the-gap or build-from-tiles). Best score per point is saved as `progress.grammar`, with a review schedule (2026-12-02): `afterPractice` / `afterReview` in `core/grammar.ts` set `due` and `step` (`REVIEW_DAYS` 1, 3, 7, 16, 35, 80, 180). A full practice with 8+/10 → 3 days, less → tomorrow; a review (one understand + one make question per due point, up to 5 points, `#greview`) moves all-right points on, keeps half-right ones, restarts all-wrong ones. Older records without `due` count from `last`. Home and the Grammar tab show a Review card when points are due. Breakdown parts matching a point's `tags` link to `#grammar=<id>` (in word pages and the Reader sheet). To add a point: add it to `data/grammar.json` with `tags` that match `data/breakdown.json` parts (`require` limits the real examples to sentences containing a string, e.g. 거예 for the future); the tests check answers, tiles and tag coverage (at least 50 matching parts per point). `tools/breakdown.py` glosses 있다 after -어/-아 as "(-어 있다) be in a state", so only real -고 있다 links to that note; likewise 보다 after -나/-(으)ㄴ가 is glossed "(-나 보다) it seems", so only real -아/어 보다 links to the "try" note, and 같다 after 것/거 as "(-ㄴ 것 같다) it seems", so 같다 "the same" doesn't link to that note.
- Quiz: Korean → English questions ask for the whole sentence's meaning; wrong options come from words on the same topic.
- Listening questions (2026-11-30): about 1 in 4 questions for words already quizzed plays the sentence without showing it (Play / Slower buttons); the Korean and its breakdown appear after answering. `pickMode` in `core/quiz.ts` chooses the question type; Settings → Listening questions turns it off (`settings.listening`). It needs a Korean voice on the device and uses the phone's synthetic voice, not recordings.
- Typing questions (2026-12-02): about 1 in 5 review questions (mode `write` in `pickMode`) shows the English meaning and example and asks for the Korean dictionary form. `checkTyped` in `core/quiz.ts` ignores spaces and punctuation and also accepts another word whose gloss is exactly the same (not `related`, which links opposites such as 가다/오다), saying which word was wanted. Hint (first syllable) grades a right answer as Hard. Settings → Typing questions (`settings.writing`).
- Listening test (2026-12-02): Home → Listening test (`#listen`). `core/listentest.ts` builds 10 items (4 word, 3 sentence, 3 dialogue, `TEST_PLAN`). Word items pick 3 lemmas with the same syllable count closest in jamo (`jamoDistance`) and exclude any with the same `soundKey` (finals reduced to the 7 heard sounds) as the word or its `pron`. Dialogue items play lines 1–2 (`speakKoreanLines` in `web/src/voice.ts`) and ask for the reply's meaning. Source: learned words, or the current unit and two before it when fewer than 20 are learned. Score saved as `progress.listenTest` (not the FSRS schedule).
- Conversations (2026-12-02): every conversation has a Play conversation button (`talkButton` / `talkRegistry` in `web/src/main.ts`, cleared on each page change) that plays the lines in turn and highlights the one being spoken (`speakConversation` in `web/src/voice.ts`). Speaker B gets a different installed Korean voice (`partnerVoice`, skipping other qualities of the same voice), or the same voice at a higher pitch. Home → Listening → Conversations (`#talks`) plays learned words' conversations one by one with the text hidden until Show text. The listening test's conversation questions use the same two-voice playback.
- Home (2026-12-02) shows the level of the next unit to study, counting learned words in that level and all before it (targets are cumulative), plus a learned/total row for each level.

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

0. **Listening test:** built 2026-12-02 (the user's "audio test" request). Ideas: choose a level or unit to test, a dictation question (type what you hear), longer conversations.

1. **Native-speaker review:** the app has a review mode (2026-12-02): Settings → Review sentences. A Korean speaker goes through words in list order on their own phone, taps All natural or the sentences that sound wrong (+ optional note), and exports `korean-review-<date>.json` (logic in `core/review.ts`; saved as `progress.reviews`, kept on reset). Apply it with `node tools/apply-review.cjs file.json`: approved words get `"review": "approved"`; flagged sentences go to `data/review-flags.json` (with the note, and `changed: true` if the sentence was edited since). Fix those with `tools/apply-fixes.cjs`, rebuild the breakdown, remove the item from review-flags.json, and set the word approved. Nobody has reviewed yet.
2. **Intermediate tier:** complete (units 93–285; the 5,690-word target is reached). **Expert tier:** started, units 286–290 (100 words), next unit 291. The target is 5,690 words in total (TOPIK 3–4), with milestones in `data/levels.json`. Same batch pipeline; set `tier: 'intermediate'` on each unit. 
3. **Grammar:** 50 points built. Set 3 (2026-12-02): -는데, -네요, -(으)러 가다, -(으)려고, 보다 comparisons, -지 마세요, -아/어 보다, -기 전에/-(으)ㄴ 후에, -(으)면서, -(으)ㄹ 때. Set 4 (2026-12-02): -죠, -거든요/-잖아요 (one point: each alone has under 50 tagged parts), -대요, -(으)ㄹ래요, -다가, -아/어 주다, -아/어도 (되다), 것 같다, -(으)려면, 동안. Spaced review is built. Set 5 (2026-12-02): 도, 만, 의, (으)로, 한테/에게/께, 부터/까지, 하고/(이)랑/와·과, -겠-, -게, -는지. Ideas: set 6 (-기, -자, -더니, -기로 하다, -(으)ㄹ까 봐, -고 나서, 처럼 — check each has 50+ tagged parts first; -거든요-style pairs can be combined), a grammar point per unit.
4. **Reader improvements:** the Reader is built; saved texts added 2026-12-02 (`core/texts.ts`, `progress.texts`, up to 30, each shows % known now vs when saved). Words spelled the same (2026-12-02): `rankByContext` in `core/reader.ts` always offers every meaning of a shared spelling (`index.siblings`) and puts first the one whose own example sentences use the most words from the same sentence (`index.contexts`, built from breakdown links); the sheet marks it "Best fit here" and the colour follows it. It only knows the words the app's sentences use, so weak context (주차장에 차를 세웠어요) can still pick wrongly. Ideas: a stronger analyser (a Kiwi WASM build) for rare endings.
5. **Small tidy-ups:** done 2026-12-02 for mom/mum, movie/film, color/colour, vacation/holiday, soccer/football in English text (glosses list the British word first). Left on purpose: "Seoul Arts Center" (a name), "apartment block" for 아파트, and American words kept second in glosses (휴대폰 "mobile phone, cell phone").
6. **Later:** a native App Store app (Expo) that reuses `data/` and `core/`, once paying for the Apple developer account is worth it.

## Lessons from the first session (what went wrong — don't repeat)

**Process**
- **Pushed with failing tests.** A command chain like `vitest | grep … && git commit` doesn't stop when tests fail, because `grep` succeeds. Run the tests as their own step and read the result before committing.
- **Tests broke as the data grew.** One test hit its time limit and another searched too narrowly for a 4-meaning word. When the data grows, expect tests that loop over it to need larger limits.
- **A duplicate word slipped in** (느끼다 was already there). Before drafting, check the planned lemmas against `data/vocab.json`, including noun/하다-verb pairs (출근 vs 출근하다). Pairs are allowed, but the noun entry's examples must use the noun (출근 첫날), not the verb, or they repeat the verb entry.
- **Scratch code got into the data.** A messy inline expression produced a wrong romanization (웹툰 → "woptun"; correct is "weptun"). Type values plainly, then grep to confirm them.
- **Shell quoting broke JavaScript.** Backticks and `${}` inside `node -e "…"` were mangled by bash. Write JS that has template strings into files, not inline commands.
- **Windows CRLF line endings** broke exact string matching in edit scripts. Normalise `\r\n` first.

**Content**
- **Editing a conversation line can break its highlight.** Changing 깨끗해요 → 깨끗했어요 left the dialogue `form` pointing at text that no longer existed. After any text fix, run `validate`.
- **Duplicate sentences across words:** short, generic examples ("미리 예약하세요.") get reused by accident. Prefer specific sentences.
- **Speech-level labels:** check that casual (반말) conversations aren't labelled polite (해요), and the reverse. `lint-content.mjs` catches most of these.
- **Written style in speech:** 그는 …했다 is written Korean. Use 그 사람은 …했어요 in examples.
- **Gender assumptions:** names (민수, 민준), 조카 and job titles don't say whether someone is male or female. Use the name or "they" in the English.
- **Facts that go out of date:** subway fares (1,400 → 1,550 won), Cheong Wa Dae's use, the drinking-age rule. Avoid facts that change over time, or check them.
- **Pronunciation and romanization:** pronunciation guides follow 표준발음 (e.g. 우연히 is not [우연이]). Romanization follows the official system, which doesn't mark tensed consonants (첫째 → cheotjae, 실제로 → siljero).
- **Spacing:** 점심시간, 건강검진, 저분 and 이분 are single words; 이 층 is two.
- **Analyser mis-splits:** Kiwi gets some words wrong, e.g. 주무세요, 왜 차요, 여권이나, 미는, 노세요, 올리브영. Spot-check the breakdown for new words and add `words`/`context` overrides.

**Earlier fixes (already solved, for context)**
- The service worker cache broke offline mode because of a `Vary` header mismatch. Fixed with `ignoreVary` and a new cache name.
- Quiz wrong-answer options could be another correct answer (homographs, synonyms). They're now blocked by the displayed text.
- Re-running `add-batch` changed entry ids. Ids are now keyed by unit, lemma and first meaning.

## Things to know

- Kiwi (kiwipiepy 0.25.1, Python 3.14 via `py`) is used for the morphology check and the breakdown. When it mis-splits a sentence, add an override in `data/lexicon.json`: `words` for a single word or `context` for one sentence.
- The 4 validator warnings that remain are known and harmless: w008, w022, w489 and w519.
- Draft batch files lived in a temporary scratchpad and are gone. `data/vocab.json` is the source of truth.
