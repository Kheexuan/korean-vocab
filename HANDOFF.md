# Handoff — where things stand (2026-12-02)

Read this first when starting new work on Korean Daily Words. The README has setup and commands.

## Current state

- **Live:** https://kheexuan.github.io/korean-vocab/ (GitHub `Kheexuan/korean-vocab`, branch `main`). Every push deploys through GitHub Actions in about 1 minute.
- **Content:** 8,790 words, 8,886 meanings, 35,555 sentences (2 examples + 1 conversation per meaning), each with a word-by-word breakdown. **Beginner** complete (1,835 words, units 1–92). **Intermediate** complete (3,855 words, units 93–285; reaches the 5,690-word target). **Expert** in progress: units 286–440 (3,100 words, TOPIK 5–6; topics range from argument, law, the economy and research to the environment, health, the media, the arts, history, technology, the mind, religion, the courts, business, diplomacy, defence, education, welfare, philosophy, film, geography, hospitals, adverbs, formal verbs, farming, transport, energy, character, housing, finance, sport, feelings, online culture, space, disasters, language terms, idioms (sajaseongeo and body idioms), government and elections, weather, physics, chemistry and electricity, ecology, online safety, criminal justice, medical treatment, pay and tax, building and utilities, clothes and tailoring, fishing, music and performance, DIY, sleep and body, pretence and character, flying, football, insurance and banking, roads and driving, cooking, green living, office paperwork, household odds and ends, funerals and family rites, hair and parcels, the seaside, school life, pharmacy and dentist, hiking and camping, sound, movement and texture words (mimetic adverbs), shops and selling, computer odds and ends, arts and crafts, stage and screen, pets, garden and woods, bathroom and grooming, kitchen kit, trains and stations, fortune and superstition, the gym, mobile phones, days out, meetings and decisions, eating out and in, renting and the flat, giving and volunteering, petty crime and the police, trades and jobs, wildlife, vegetables, fruit and fish, bakery and street snacks, drinks, face and body, build and looks, seasons and winter, online chat, ball games, golf, swimming and athletics, cars, maths, laundry and fabrics, stationery, hospital stays, weddings and pregnancy, babies and toddlers, exams, jobs and contracts, civil records and ID, neighbours and manners, and academic and policy vocabulary; `tier: 'expert'`). Expert target is 10,635 words in total, so about 1,845 to go. **Grammar:** 100 points in 10 sets (see Grammar tab below).
- **Expert batches:** next starts at unit 441. On 2026-12-02 the user said to keep going batch after batch until the Expert target, without stopping to ask; commit and push each batch after the full test run passes. Everyday topics are now mostly covered: new candidates come from formal, academic and news vocabulary (check each list with a duplicate check first; about two thirds of everyday candidates already exist). Before drafting, check candidates against existing lemmas AND their `forms` (이런/저런/그렇게 are forms of 이렇다/저렇다/그렇다; 뵈다 = 뵙다; 갖다 = 가지다).
- **Quality:** all checks pass (`npm run validate`, `py tools/check_morph.py`, `npm test`: 74 tests, about 4 minutes). Every entry is still `"review": "draft"`: no native Korean speaker has checked anything yet (the review mode in Settings is ready for one). **Commit only after the full test run passes** (check the exit code, not just `tail`).
- **Progress estimate (2026-12-02, without native review):** about 60% of the full Expert-level goal (words 54%, grammar about 35%, app features about 90%); about 85–90% of the everyday-conversation (Intermediate) goal, where grammar is the main gap.
- **Widget:** `scriptable/VocabWidget.js` is current. It hasn't changed since the user last pasted it into Scriptable.

## Features already built

- PWA (Vite + TypeScript, vanilla DOM), offline via a service worker.
- Home, Words (fold-out units, search, filter), word page, quiz and Settings tabs.
- Mark-as-learned. The quiz only uses learned words and runs on FSRS spaced repetition (ts-fsrs). Conversation examples unlock once a word is learned.
- Words with the same spelling but different meanings are kept apart (numbered and linked), and quiz distractors never include another correct answer.
- Pronunciation uses the Web Speech API. Voice and speed are set in Settings; iPhone Enhanced/Premium voices are recommended.
- Scriptable widget: home screen sizes and the Lock Screen. It picks a new word every 3 minutes; tapping it opens the word in the app.
- Reader tab (`core/reader.ts`): paste Korean text and each word is coloured learned / to learn / not in the app, with a tap-to-see sheet and a "words to learn" list. Matching uses exact word shapes from the examples and breakdown first, then particle stripping, then ending rules (marked as guesses, dotted underline).
- Grammar tab (trial, 2026-11-30; design in `docs/superpowers/specs/2026-11-30-grammar-trial-design.md`): 100 points in `data/grammar.json` (sets 2–10 added 2026-12-02/03; the list shows sets of 10 via `GRAMMAR_SETS` in `web/src/main.ts`), logic in `core/grammar.ts`. Each point has a note, forms, hand-written examples, real app sentences (found through the breakdown tags, learned words first), and 10 practice questions (5 understand, 5 make: fill-the-gap or build-from-tiles). Best score per point is saved as `progress.grammar`, with a review schedule (2026-12-02): `afterPractice` / `afterReview` in `core/grammar.ts` set `due` and `step` (`REVIEW_DAYS` 1, 3, 7, 16, 35, 80, 180). A full practice with 8+/10 → 3 days, less → tomorrow; a review (one understand + one make question per due point, up to 5 points, `#greview`) moves all-right points on, keeps half-right ones, restarts all-wrong ones. Older records without `due` count from `last`. Home and the Grammar tab show a Review card when points are due. Breakdown parts matching a point's `tags` link to `#grammar=<id>` (in word pages and the Reader sheet). To add a point: add it to `data/grammar.json` with `tags` that match `data/breakdown.json` parts (`require` limits the real examples to sentences containing a string, e.g. 거예 for the future); the tests check answers, tiles and tag coverage (at least 50 matching parts per point). `tools/breakdown.py` glosses 있다 after -어/-아 as "(-어 있다) be in a state", so only real -고 있다 links to that note; likewise 보다 after -나/-(으)ㄴ가 is glossed "(-나 보다) it seems", so only real -아/어 보다 links to the "try" note, and 같다 after 것/거 as "(-ㄴ 것 같다) it seems", so 같다 "the same" doesn't link to that note.
- Quiz: Korean → English questions ask for the whole sentence's meaning; wrong options come from words on the same topic.
- Listening questions (2026-11-30): about 1 in 4 questions for words already quizzed plays the sentence without showing it (Play / Slower buttons); the Korean and its breakdown appear after answering. `pickMode` in `core/quiz.ts` chooses the question type; Settings → Listening questions turns it off (`settings.listening`). It needs a Korean voice on the device and uses the phone's synthetic voice, not recordings.
- Typing questions (2026-12-02): about 1 in 5 review questions (mode `write` in `pickMode`) shows the English meaning and example and asks for the Korean dictionary form. `checkTyped` in `core/quiz.ts` ignores spaces and punctuation and also accepts another word whose gloss is exactly the same (not `related`, which links opposites such as 가다/오다), saying which word was wanted. Hint (first syllable) grades a right answer as Hard. Settings → Typing questions (`settings.writing`).
- Listening test (2026-12-02): Home → Listening test (`#listen`). `core/listentest.ts` builds 10 items (4 word, 3 sentence, 3 dialogue, `TEST_PLAN`). Word items pick 3 lemmas with the same syllable count closest in jamo (`jamoDistance`) and exclude any with the same `soundKey` (finals reduced to the 7 heard sounds) as the word or its `pron`. Dialogue items play lines 1–2 (`speakKoreanLines` in `web/src/voice.ts`) and ask for the reply's meaning. Source: learned words, or the current unit and two before it when fewer than 20 are learned. Score saved as `progress.listenTest` (not the FSRS schedule).
- Conversations (2026-12-02): every conversation has a Play conversation button (`talkButton` / `talkRegistry` in `web/src/main.ts`, cleared on each page change) that plays the lines in turn and highlights the one being spoken (`speakConversation` in `web/src/voice.ts`). Speaker B gets a different installed Korean voice (`partnerVoice`, skipping other qualities of the same voice), or the same voice at a higher pitch. Home → Listening → Conversations (`#talks`) plays learned words' conversations one by one with the text hidden until Show text. The listening test's conversation questions use the same two-voice playback.
- Home (2026-12-02) shows the level of the next unit to study, counting learned words in that level and all before it (targets are cumulative), plus a learned/total row for each level.
- Daily goal (2026-12-02, `core/daily.ts`): Home opens with a Today card: answers today vs `settings.dailyGoal` (10/20/30/50, default 20, set in Settings), the streak, the last 7 days, and one next-step button (quiz if anything is ready, else due grammar, else the next unit). Quiz answers count through `days[d].new/reviews`; grammar and listening-test answers are logged with `logPractice` as `days[d].other`, and they keep the streak too. A Practise list (quiz, grammar, listening test, conversations) replaces the three separate cards.
- Listening test options (2026-12-02): `#listen` is a setup page (words to test: learned words, current units, or a whole level, saved as `settings.listenScope`; typed questions on/off, `settings.dictation`); `#listen=go` starts. With typed questions on, `DICTATION_PLAN` swaps two word questions for dictation (`checkDictation` in `core/listentest.ts`: exact spelling is right; a spelling with the same `soundKey` is marked wrong but told "sounds right").
- Loading (2026-12-02): `web/public/sw.js` (cache `korean-vocab-v3`) serves the .json word lists from the saved copy at once and refreshes them in the background, so the phone no longer waits for ~3 MB on every launch; new data shows from the next launch. Pages stay network-first.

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

0. **Listening test:** built 2026-12-02 (the user's "audio test" request); level/unit choice and dictation added the same day. Ideas: longer conversations, sentence dictation.

1. **Native-speaker review:** the app has a review mode (2026-12-02): Settings → Review sentences. A Korean speaker goes through words in list order on their own phone, taps All natural or the sentences that sound wrong (+ optional note), and exports `korean-review-<date>.json` (logic in `core/review.ts`; saved as `progress.reviews`, kept on reset). Apply it with `node tools/apply-review.cjs file.json`: approved words get `"review": "approved"`; flagged sentences go to `data/review-flags.json` (with the note, and `changed: true` if the sentence was edited since). Fix those with `tools/apply-fixes.cjs`, rebuild the breakdown, remove the item from review-flags.json, and set the word approved. Nobody has reviewed yet.
2. **Intermediate tier:** complete (units 93–285; the 5,690-word target is reached). **Expert tier:** units 286–440 done, next unit 441. Batches are 4–5 units of 20 words. Unit titles and goals live in `data/levels.json`.
3. **Grammar:** 100 points built. Set 10 (2026-12-03): -아/어야겠다, -(으)ㄹ 테니까, -나/-(으)ㄴ가 보다, -다는/-(이)라는, -다니/-(이)라니, -(으)ㄹ 뿐이다/N뿐, -는 대로, -에 비해, -는 김에 (tag carries id w3642, the 김 entry), -(으)ㄴ 채로; `tools/breakdown.py` now glosses -겠 after -어야/-아야 as "(-아/어야겠다) I'd better", and the -겠- point (`get`) excludes that gloss. Set 9 (2026-12-03): -(으)ㄴ/는 편이다, -기로 하다, -을/를 위해서, -에 대해서, 덕분에, -에 따라/-에 따르면, 정도, -는 바람에, -는 척하다, -던데(요). `pointForPart` now skips points whose `exclude` matches (so (으)로 excludes the -기로 하다 gloss). Set 8 (2026-12-03): -다면서(요), -(으)ㄹ수록, -더라고요, -아/어 두다·놓다, -게 되다, -자마자, -느라(고), -도록, 만큼, -거나/-든지; `tools/breakdown.py` now glosses -든지 after a verb stem as "or, either … or" (after 이다, as in 언제든지, it stays "any … at all"). Set 7 (2026-12-03): -(으)ㄴ 적이 있다, -(으)ㄹ 줄 알다/모르다, -고 나서, 처럼, 대신/-는 대신, -(으)ㄹ까 봐 (`require` limits its app examples to sentences with 까 봐), -(으)ㄹ 뻔하다, -기는 하다, -던/-더니, -적. Expert batch sentences were written to use these so each passed the 50-part bar; `tools/breakdown.py` now glosses 나다 after -고 as "(-고 나서) after doing". Set 6 (2026-12-02, chosen by counting untagged parts in breakdown.json): 이에요/예요, -ㅂ니다/-습니다, 반말 -아/어 and -야, -(으)시-, 들, -기, 때문에, (이)라서, -자, 마다/쯤/씩; 않다 now tagged on negation. Set 3 (2026-12-02): -는데, -네요, -(으)러 가다, -(으)려고, 보다 comparisons, -지 마세요, -아/어 보다, -기 전에/-(으)ㄴ 후에, -(으)면서, -(으)ㄹ 때. Set 4 (2026-12-02): -죠, -거든요/-잖아요 (one point: each alone has under 50 tagged parts), -대요, -(으)ㄹ래요, -다가, -아/어 주다, -아/어도 (되다), 것 같다, -(으)려면, 동안. Spaced review is built. Set 5 (2026-12-02): 도, 만, 의, (으)로, 한테/에게/께, 부터/까지, 하고/(이)랑/와·과, -겠-, -게, -는지. Ideas: set 11 (count untagged parts in breakdown.json first with a script like the one that found set 10: walk every part, skip those any point matches, sort by count; leftover candidates -(으)ㄹ걸 그랬다 (parsed as 거 + ㄹ, needs a breakdown rule first), -라도, -(으)며, -(으)ㄹ 텐데, -고 말다, -아/어 가지고; write batch sentences that use them until each has 50+ tagged parts), a grammar point per unit.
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
