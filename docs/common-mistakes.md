# Common mistakes in the word list

Found in the review of 2026-12-03 (all 85 phrases read by hand; every word's romanisation checked by script). Read this before drafting new words or phrases. No native Korean speaker has reviewed the content yet, so this list covers what a careful non-native check can catch.

## Checks to run after any content change

| Check | Command | Catches |
|---|---|---|
| Structure | `node tools/validate.mjs` | missing fields, stale breakdowns, a form that is not in its sentence |
| Romanisation | `node tools/check-rom.cjs` | romanisation that does not match the spelling (new, 2026-12-03) |
| Style | `node tools/lint-content.mjs` | speech level, punctuation, he/she |
| Word forms | `py tools/check_morph.py` | examples where the taught word is not really in the sentence |
| Tests | `npx vitest run` | everything else; run before every commit |

## 1. Romanisation

About 80 of 9,950 words had a wrong romanisation. All were typed by hand, and the checker now covers them. The patterns, most common first:

| Mistake | Wrong | Right | Rule |
|---|---|---|---|
| Showing tense sounds | 치과 chikkwa, 여건 yeokkeon, 옆방 yeoppang | chigwa, yeogeon, yeopbang | Revised Romanization never shows tensing. Write the spelling's consonant. |
| Dropping a doubled letter | 올라가다 olagada, 갑판 gapan, 펭귄 pengwin, 헹구다 henguda, 곱빼기 gopbaegi | ollagada, gappan, penggwin, hengguda, gopppaegi | Romanise each syllable in full: ㅇ final + ㄱ is ngg, ㅂ + ㅃ is ppp. |
| ㅢ written as i or eui | 축의금 chugigeum, 강의실 gangeuisil | chuguigeum, ganguisil | ㅢ is always ui, even when it sounds like ㅣ. |
| Adding a letter | 세우다 seuuda, 떼다 ttetda, 트라우마 teuraauma | seuda, tteda, teurauma | Count syllables: one vowel each. |
| Wrong vowel | 관측 gwanchuk, 석쇠 seokswe, 멀티탭 meoltitap, 뾰로통 pporotong | gwancheuk, seoksoe, meoltitaep, ppyorotong | ㅡ eu, ㅚ oe, ㅐ ae, ㅛ yo. |
| Missing nasal change | 존댓말 jondaetmal, 뒷면 dwitmyeon, 회전목마 mokma | jondaenmal, dwinmyeon, mongma | k/t/p before ㄴ or ㅁ becomes ng/n/m. |
| Missing liaison | 못이 motsi, 홀인원 holinwon, 아삭아삭 asakasak | mosi, horinwon, asagasak | A final consonant moves onto a following vowel. |
| ㅎ after a final | 발효 baryo, 잃어버리다 ilheobeorida, 조깅하다 jogingada | balhyo, ireobeorida, joginghada | ㅎ stays after ㄹ, ㄴ, ㅁ, ㅇ; ㅀ + vowel loses the ㅎ. |
| Hyphens in repeated words | 너덜너덜 neodeol-neodeol | neodeolleodeol | No hyphens; apply the sound rules across the join. |

Real exceptions (added ㄴ as in 꽃잎 kkonnip, 알약 allyak; compounds such as 맛없다 madeopda; loanwords such as 온라인 onlain) are listed in `tools/rom-accepted.json`. Check a dictionary pronunciation before adding one.

## 2. Unnatural Korean

- **Forcing a grammar pattern into a sentence.** The worst lines came from making an idiom unit also practise -만큼, -도록 or -는데. Examples: 마음에 드는 만큼 비싸더라고요; 회사를 살리도록 구조조정을 했어요 (use -려고 for purpose); 대화하다가 아는 척했는데 들켰어요 (two -는데 in a row). Write the natural sentence first; only keep a pattern if it fits.
- **An idiom on the wrong subject.** 잔소리가 귀에 못이 박힐 정도예요 is wrong: the person hears it (잔소리를 귀에 못이 박히도록 들었어요). Check who or what the idiom's subject is.
- **An idiom that contradicts the sentence.** 코가 높은 척하다 ("pretend to be stuck-up") and 입이 짧아서 배부를 만큼만 먹어요 made no sense. Reread each line for meaning, not only grammar.
- **A discourse phrase said by the wrong speaker.** 그러고 보니 ("now that you mention it") must answer something the other person just said.
- **A transitive verb with no object.** 도둑이 훔쳤어요 needs what was stolen.
- **Digits in a Korean line.** 5만 원 should be 오만 원 in new content. Older units (about 170 lines, mostly years and percentages) still have digits and were left alone.

## 3. English translations

- **A neat English idiom that is not the same meaning.** 그림의 떡 is something you want but cannot have, not "pie in the sky" (an empty promise). 파리를 날리다 is literally shooing flies away, not swatting them. Check the literal note against the Korean verb.
- **Translating the gloss, not the sentence.** 손이 크다 in a line about making a hundred heads of kimchi is "makes huge amounts", not "generous".
- **Dropping hearsay.** -대요, -래요 need "apparently" or "they say".
- **Guessing a time.** 열두 시 is "twelve o'clock", not "midnight", unless the sentence says so.
- **Ambiguous English.** "People who gossip easily lose trust" can be read two ways; reword.
- **American words in older units.** New content is British. Beginner units still have store, elevator, apartment, sneakers, restroom and gotten in about 100 lines; their glosses list both forms, so they were left alone.
- **Spelling variants.** Give the standard form in a note when the common one differs (화이팅 is common; 파이팅 is standard).

## 4. Word-by-word breakdown

The breakdown is built by `tools/breakdown.py` from the analyser's output and `data/lexicon.json`. One gloss per tag is not always enough:

- **Helper verb 보다.** It was explained as "try doing" everywhere. It is "for fear that" after -(으)ㄹ까 (놓칠까 봐), "after doing, I found" after -고 or -다 (알고 보니, 하다 보니), "it seems" after -나, -(으)ㄴ가, -려나, and plain "see" with no ending before it. Fixed in the tool; about 100 sentences changed.
- **Ending -니 in the middle of a sentence.** It was explained as a casual question. Mid-sentence it means "when, since" (보니, 테니). Fixed in the lexicon.
- **Rule for next time:** when a new unit teaches a pattern built on a common helper (보다, 있다, 나다, 되다, 주다, 버리다), look at three breakdowns that use it before publishing.

## 5. Tooling habits

- A shell command chained with `&` after `&&` can stop partway and report success. After a rebuild, check `git status` and rerun `validate`.
- After any edit to a Korean sentence, rebuild the breakdown (`py tools/breakdown.py`); `validate` reports stale ones.
- Fix lists go through `tools/apply-fixes.cjs`. The file for this review is `tools/drafts/fixes-2026-12-03-phrases.cjs` and shows the format.
- When a sentence changes, check its `form` field still appears in it.
