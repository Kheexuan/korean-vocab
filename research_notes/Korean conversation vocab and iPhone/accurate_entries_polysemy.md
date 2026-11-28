# Building Accurate, Verified Korean–English Vocabulary Entries (Polysemy, Examples, QA)

Research date: 2026-11-28. Tool budget was limited (about 20 calls), so several points are marked as gaps or inferences. Some krdict pages returned 404 to the fetcher, so a few structural details come from third-party wrappers. They are labelled as such.

## How does 한국어기초사전 (krdict) structure entries and what does the Open API / download provide?

### Takeaway
krdict is a learner's dictionary of about 50,000 headwords. Each sense has a Korean definition plus a translated equivalent word and translated definition, in English and 10 other languages. Examples come as phrases, sentences or dialogues. The Open API (50,000 calls/day) returns POS, grade, pronunciation, conjugations, original-language (hanja) info, senses, examples, sentence patterns and related words. Translations cover headwords and definitions. I found no evidence that example sentences carry English translations, and one wrapper says they don't.

### Cited Findings
- Scale and history: about 50,000 basic headwords. Trial operation ran 2012 to Sept 2015, and full operation began Oct 2015. — [NIKL 새국어생활 2016](https://www.korean.go.kr/nkview/nklife/2016_4/26_0401.pdf) (via search snippet; the PDF wasn't machine-readable here)
- Grade marks: "★★★ Elementary vocabulary, ★★ Intermediate vocabulary, ★ Advanced vocabulary." — [krdict English help](https://krdict.korean.go.kr/eng/help/helpList)
- Examples "in diverse forms of phrase, sentence types, and conversation" (구 / 문장 / 대화). — [krdict English help](https://krdict.korean.go.kr/eng/help/helpList)
- The English version was made by translating the dictionary's headwords and definitions into English. Help text says users can look up "individual words, or idioms·proverbs, in Korean or English." — [krdict English help](https://krdict.korean.go.kr/eng/help/helpList); [krdict mobile help](https://krdict.korean.go.kr/m/eng/help)
- Open API, search (`/api/search`) parameters:
  - `key`, a 32-char hex key issued after an application
  - `q`
  - `part` = word / ip (idiom/proverb) / dfn / exam
  - `translated` = y/n with `trans_lang` (codes 0–11)
  - `advanced` = y, which enables the filters target, lang, method, type1/2, level, pos, multimedia, letter_s/e, sense_cat, subject_cat
  - `method` = exact / include / start / end
  - `sort` = dict / popular
  - paging with `start` (1–1000) and `num` (10–100)
  - Search results carry sense_order and translation (trans_word, trans_dfn).
  — [krdict Open API info](https://krdict.korean.go.kr/kor/openApi/openApiInfo)
- Open API, view (`/api/view`, `method` = word_info or target_code). `word_info` returns:
  - word, word_unit, pos, word_type (고유어/한자어/외래어/혼종어), word_grade
  - original_language_info (original_language, language_type), which is the hanja/source-language field
  - pronunciation_info
  - conju_info (conjugation_info and abbreviation_info, each with its own pronunciation)
  - sense_info (definition, reference) → example_info (type, example)
  - multimedia_info (label, type, link)
  - pattern_info (pattern, pattern_reference)
  - rel_info (word, type, link_type, link_target_code, link)

  The doc's view table doesn't list sense_order or translation. Translation fields appear in the search output, and `translated=y` is also accepted by view. The list of allowed values for example `type` isn't given. — [krdict Open API info](https://krdict.korean.go.kr/kor/openApi/openApiInfo)
- Daily limit: error 010, "Daily API Limit Exceeded", above 50,000 calls/day. — [krdict Open API info](https://krdict.korean.go.kr/kor/openApi/openApiInfo); also reported by [velog blog](https://velog.io/@joeun-01/Spring-Boot-한국어기초사전-API-연동하기)
- A third-party wrapper (krdictpy) documents the view response as definition_info → {definition, reference, translations, example_info[{type, example}], pattern_info, related_info}. The search response has only a single `example` string per result, plus target_code, word, url, homograph_num. — [krdictpy docs (search snippet)](https://krdictpy.readthedocs.io/en/v3.0.0/return_types/)
- An Elixir KRDict wrapper says example sentences come back "with no translations per sentence available." — [korean_dictionary hexdocs (search snippet)](https://hexdocs.pm/korean_dictionary/KoreanDictionary.html)
- Full-dump derivative: a Hugging Face dataset built from the krdict "xls_20230601" release says some words have examples in other languages, so parts of it work as a parallel corpus. It doesn't confirm English example translations. The train split has 74,936 rows. — [HF hac541309/basic_korean_dict](https://huggingface.co/datasets/hac541309/basic_korean_dict/blame/main/README.md)
- License: krdict says all site materials are under "Creative Commons Attribution – Share Alike." Anyone may use them "for all purposes, including commercial use," with attribution required, and derived works "must be distributed under the same license." Multimedia other than text (images, video, sounds, **pronunciations**) are "treated differently" and need a separate check. The page names no version. Third parties and the HF card cite CC BY-SA 2.0 KR. — [krdict copyright terms](https://krdict.korean.go.kr/eng/kboardPolicy/copyRightTermsInfo); [CC BY-SA 2.0 KR deed](https://creativecommons.org/licenses/by-sa/2.0/kr/deed.en)
- License inconsistency: the HF derivative's metadata says cc-by-sa-3.0, but its card text says the source is cc-by-sa-2.0. — [HF hac541309/basic_korean_dict](https://huggingface.co/datasets/hac541309/basic_korean_dict/blame/main/README.md)

### Inferences
- **COMMERCIAL FLAG:** krdict text (definitions, translated equivalents, Korean examples) can be used commercially, but **share-alike** applies. If you build on krdict content, the derived vocabulary dataset probably has to be released under CC BY-SA too. That may be acceptable for the data file inside a commercial app, but it conflicts with keeping the dataset proprietary. Get a lawyer's view on whether app-bundled data counts as "distribution" of a derivative. Audio and pronunciation files need separate clearance.
- To keep your own dataset unencumbered, use krdict as a **verification reference**: check that a sense exists and how it is ordered, rather than copying definitions or examples. Your own definitions and examples are then not derivatives. This is a design choice, not legal advice.
- The practical download route is krdict's full-dictionary export (XML/XLS from the site's download menu; the HF card cites "xls_20230601"). It beats scraping through the 50k/day API. I could not verify the exact element names of the XML, which are thought to be LMF-style (LexicalEntry / Sense / Equivalent / SenseExample).

### Gaps
- I couldn't confirm the exact enumerated values of example_info `type` (expected 구 / 문장 / 대화 based on the help page wording) or the XML dump schema. The official pages returned 404 or binary content.
- I couldn't confirm what share of krdict example sentences have English translations. The evidence (Elixir wrapper; the krdict help says headwords and definitions were translated) points to none or almost none. Pull one entry with `translated=y&trans_lang=1` and inspect it.
- The current total count of krdict examples and senses wasn't found. One English search page showed "6,850 usage examples" for 눈 results only.

## Homonyms vs polysemy: how krdict separates homographs and how apps should present them

### Takeaway
krdict gives each homograph its own entry with a superscript number. Polysemous meanings are numbered senses inside an entry. For example, 눈¹ = eye with 6 senses, 눈⁴ = snow, 눈² = gradation marks, 눈³ = mesh, 눈⁵ = bud. Apps should model homographs as separate lexemes and senses as children.

### Cited Findings
- krdict English search for 눈 returns five homograph entries:
  - **눈¹** (noun): six senses, namely eye, seeing ability, judgment, viewpoint, direction of gaze, and eye of a typhoon
  - **눈⁴** (noun): snow
  - **눈²** (noun): gradation/calibration marks
  - **눈³** (noun): mesh, and the intersection points on a go board
  - **눈⁵** (noun): bud

  Results were displayed in the order 눈¹, 눈⁴, 눈², 눈³, 눈⁵, which looks like grade or popularity order rather than number order. Each sense had an English equivalent and a translated definition. — [krdict English search 눈](https://krdict.korean.go.kr/eng/dicMarinerSearch/search?nation=eng&nationCode=6&mainSearchWord=%EB%88%88)
- The search API exposes `homograph_num` and `target_code` per entry, according to the wrapper docs. The view API can fetch by `target_code`. — [krdictpy (snippet)](https://krdictpy.readthedocs.io/en/v3.0.0/return_types/); [krdict Open API info](https://krdict.korean.go.kr/kor/openApi/openApiInfo)

### Inferences
- Use krdict's `target_code` as the stable foreign key for each homograph. Store `homograph_no` (the superscript) for display. Never merge 배 (ship), 배 (pear) and 배 (belly) into one word with three senses. They are distinct lexemes, often with different origins. 차 (car, 車) and 차 (tea, 茶) share the same hanja-derived form but different hanja, and the hanja field disambiguates them. 말 = horse vs speech: both are native words with no hanja, so only the homograph number and the definition separate them.
- Display: show the homograph number subtly (말¹ / 말²) or with a gloss chip ("말 · horse"). Sort homographs by learner frequency or grade, not superscript number. krdict itself seems to do this.
- In SRS, make each (lexeme, sense) its own card, or at least each lexeme. Otherwise learners see "배 = ship" marked wrong when they answered "pear."
- Distinguishing long and short vowels (눈 eye [눈] vs snow [눈ː] in standard pronunciation) is a nice extra. krdict pronunciation_info may encode vowel length, but I didn't verify this.

### Gaps
- I couldn't verify how krdict's homograph numbering is assigned, or whether vowel-length marks appear in pronunciation_info for 눈/말/배.

## Sources of English-translated Korean example sentences and their commercial licensing

### Takeaway
No large, commercially clean, human-verified ko–en sentence source exists. Tatoeba is small: only about 16k Korean sentences in total, under CC BY 2.0 FR. It is commercial-OK with attribution but of variable quality. AI Hub corpora are large (1.6M pairs), but they need application and approval, terms are set per dataset, and some forbid commercial use or redistribution. krdict examples are Korean-only. The realistic path is to write your own examples, then verify them.

### Cited Findings
- **Tatoeba**: Korean has **16,027** sentences and English has 2,050,580. Only a subset of the Korean sentences are linked to English. — [Tatoeba stats](https://tatoeba.org/en/stats/sentences_by_language)
- Tatoeba sentence files are "released under CC BY 2.0 FR", and some sentences are also CC0 1.0 (the "Sentences (CC0)" export). Audio licenses are chosen by each contributor, and "if the license field is empty you may not reuse the audio outside the Tatoeba project." A sentence-pairs export tool and a "Users' sentence reviews" file are available. Weekly exports appear on Saturdays. — [Tatoeba downloads](https://tatoeba.org/en/downloads)
- Tatoeba quality: community threads show informal native checking and suspected machine translation by some contributors (the example given was Finnish). The collection is "not fundamentally sorted" by difficulty. — [Tatoeba wall thread 39500](https://tatoeba.org/en/wall/show_message/39500)
- A Tatoeba-Challenge (Helsinki-NLP) derivative for jpn–kor is relicensed CC BY-NC-SA 4.0 and says "use with your own risk." This shows that derivative bundles can carry stricter licenses than the source. — [HF sappho192/Tatoeba-Challenge-jpn-kor](https://huggingface.co/datasets/sappho192/Tatoeba-Challenge-jpn-kor/blob/main/README.md?code=true)
- **AI Hub Korean–English translation corpus**: 1,602,418 pairs, split into spoken 400,000, conversation 100,000, news 801,387, Korean culture 100,646, decree 100,298, and government websites 100,087. Korpora supports load-only use "because of license issues." Users must log in to AI Hub, apply and download manually. — [Korpora AI Hub translation](https://ko-nlp.github.io/Korpora/ko-docs/corpuslist/aihub_translation.html)
- AI Hub access and licensing vary by dataset. Some data is only usable inside a controlled "Safe Zone." Some datasets carry 공공누리 Type 4, which bars commercial use and modification. A Korean Copyright Commission guide says models trained on public works may be commercialized, but **reselling the training dataset itself is prohibited**. Law-firm guidance advises checking commercial-use permission, redistribution and derivative-use scope per dataset. — [korea.kr](https://www.korea.kr/multi/visualNewsView.do?newsId=148975097); [copyright.or.kr guide](https://www.copyright.or.kr/gov/nuri/guide/index.do); [Shin & Kim newsletter](https://www.shinkim.com/kor/media/newsletter/3476)
- The AI Hub application form includes terms of use set by NIA, the operator. — [AI Hub 사용신청서 (docx)](https://aihub.or.kr/web-nas/aihub21/files/public/FAQ%20%EC%8B%A0%EA%B7%9C%EB%93%B1%EB%A1%9D/%EC%9D%B8%EA%B3%B5%EC%A7%80%EB%8A%A5%20%ED%95%99%EC%8A%B5%EC%9A%A9%20%EB%8D%B0%EC%9D%B4%ED%84%B0%20%EC%82%AC%EC%9A%A9%EC%8B%A0%EC%B2%AD%EC%84%9C.docx)
- **Alternative Korean-only government word list**: 모두의한국어 단어장 (KERIS) on data.go.kr. It is CSV with the fields word, example sentence (예문), POS, pronunciation and meaning (뜻). The license is "이용허락범위 제한 없음" (no restriction), it is free, and it was last modified 2025-09-24. The page doesn't say whether 뜻 is in English. — [data.go.kr 15133656](https://www.data.go.kr/data/15133656/fileData.do)
- Research on Korean MT corpora notes that "human supervision is generally minimized or excluded" in pseudo-generated parallel data, so quality goes unverified. — [arXiv 2209.15285](https://arxiv.org/pdf/2209.15285v1)

### Inferences
- **COMMERCIAL FLAGS:**
  - Tatoeba: commercial OK under CC BY 2.0 FR with attribution, and CC0 for a subset. Per-sentence attribution is ideal. Audio needs a per-file check.
  - krdict: CC BY-SA, so share-alike applies.
  - AI Hub: treat as **not usable for shipping sentences in an app** unless the specific dataset's terms explicitly allow commercial redistribution. Even then, raw-data redistribution is likely barred and access may be limited to approved (often domestic) applicants. Its news, decree and government-web domains also don't suit conversation learners.
  - OPUS: licenses are set per sub-corpus, and many sub-corpora (OpenSubtitles, CCMatrix, etc.) are unclear or non-commercial. Avoid OPUS for shipped content. I didn't fetch OPUS pages, so this is an inference.
  - Wiktionary: CC BY-SA, so share-alike applies, and it has few Korean examples. Not verified here.
  - Naver / Daum / Papago dictionaries: proprietary. Use for **checking only**, never copying.
- Tatoeba kor–eng is useful as a seed or check pool (perhaps a few thousand pairs). Filter it to sentences whose owner is a self-declared native Korean speaker (the user-skill-levels export) and sentences that are reviewed "OK" (reviews export). Still review every one.

### Gaps
- I found no exact count of Tatoeba kor–eng linked pairs. Compute it from the sentence-pairs export or from sentences + links.
- I couldn't access the text of AI Hub's per-dataset license or its foreign-user eligibility.
- I didn't fetch OPUS or Wiktionary license and count pages.

## Accuracy pitfalls and verification (cross-check, native review, morphological checks)

### Takeaway
The main risks are LLM- or MT-generated examples that use the wrong sense, an unnatural register, or Konglish, and translations that drift from the target sense. Effective verification for a solo developer has five layers:
1. Sense-existence check against krdict, plus a reference-only lookup in Naver.
2. An automated morphological check (Kiwi) that the headword, or its stem, actually occurs in each example.
3. Register and length lint rules.
4. Back-translation or LLM-as-critic disagreement flags.
5. Native-speaker review of everything shipped, or at least everything flagged.

### Cited Findings
- kiwipiepy is Apache-2.0 (the model package license should be checked separately).
  - `kiwi.tokenize()` returns tokens with form / tag / start / len.
  - Verb and adjective stems are tagged VV / VA, with -R/-I regular and irregular suffixes since 0.12. The final ending is a separate EF token.
  - The tagset is Sejong-based (NNG, NNP, NNB, VV, VA, VX, VCP, MAG, JKS... EF, EC, ETM, XSV, XSA...).
  - It has typo correction (`typos='basic'`, etc.) and `split_into_sents()`, which the docs call experimental.

  — [kiwipiepy GitHub](https://github.com/bab2min/kiwipiepy)
- krdict's view API gives `pattern_info` (sentence patterns such as "1이 2를 …") and `conju_info`. These are useful for checking that an example uses the verb in a valid frame and for showing conjugation tables. — [krdict Open API info](https://krdict.korean.go.kr/kor/openApi/openApiInfo)

### Inferences
- **Morphological occurrence check** (automated):
  - Map krdict POS to Kiwi tags: 명사→NNG/NNP/NNB, 동사→VV(+XSV for 하다 verbs), 형용사→VA(+XSA), 부사→MAG.
  - Strip the final 다 from verbs and adjectives to get the stem.
  - Tokenize each example and assert that a token with form == stem and a compatible tag exists. For 하다 verbs, check for the sequence NNG + XSV(하).
  - Irregulars (듣다→들어요, 돕다→도와요) are handled by Kiwi's lemmatized stems (VV-I), but test them.
  - This catches examples that use a synonym instead of the target word. It **cannot** check that the right homograph or sense is used: 배 in 배가 아파요 parses as NNG 배 no matter which 배 is meant.
- **Sense-correctness check:** have an LLM or a native speaker answer "which krdict sense number does 배 have in this sentence?" with the krdict sense list in the prompt, and flag any mismatch with the tagged sense. Use 2+ independent model calls and flag disagreement.
- **Translation check:** back-translate the Korean with an MT system (Papago/DeepL, for checking only) and compare it semantically with your English. Flag cases where the gloss of the target word in the English line isn't one of the sense's English equivalents.
- **Pitfalls to lint:**
  - Konglish false friends (핸드폰, 파이팅, 원샷, 서비스 = freebie, 미팅 = group blind date)
  - Speech level mixed within one dialogue
  - 당신 used as a generic "you"
  - Overuse of pronouns 나/너/그녀
  - Literal calques of English ("I think that...")
  - Dictionary-style 합니다 in casual scenes
  - Examples over about 15 eojeol for beginners
  - Wrong particles after a vowel or consonant (이/가, 을/를); Kiwi or a spellchecker catches some of these
- **Native-speaker review** is the final gate. Budget it as about 5–10 seconds per sentence with a simple accept / fix / reject UI, and have at least one native reviewer for every shipped sentence. Record reviewer and date in the entry.

### Gaps
- I found no published lexicography or KFL paper here that quantifies LLM error rates for Korean example sentences. This needs a dedicated search (e.g., RISS / KCI).
- I didn't verify the license of the kiwipiepy model files or check Mecab-ko-dic's license (mecab-ko-dic is thought to be Apache-2.0, unverified here).

## Recommended entry JSON schema and solo-developer QA pipeline

### Takeaway
Model lexeme → senses → examples. Record provenance and verification status on every example. Run a staged pipeline:
1. Import the krdict skeleton.
2. Author or generate examples.
3. Run automated checks.
4. Do LLM-critic sense tagging.
5. Have a native speaker review.
6. Freeze.

The schema below is my design, informed by the krdict fields cited above.

### Cited Findings
- Fields worth mirroring from krdict: target_code, word, homograph_num, pos, word_type, word_grade, original_language (hanja), pronunciation, conjugations, sense order, definition, translations (trans_word, trans_dfn), example type (phrase/sentence/dialogue), pattern, related words. — [krdict Open API info](https://krdict.korean.go.kr/kor/openApi/openApiInfo); [krdictpy (snippet)](https://krdictpy.readthedocs.io/en/v3.0.0/return_types/)

### Inferences
Suggested schema (one JSON object per homograph lexeme):
```json
{
  "id": "ko-배-2",
  "lemma": "배",
  "homograph_no": 2,
  "krdict_target_code": 0,
  "pos": "noun",
  "word_type": "native",
  "hanja": null,
  "pronunciation": "배",
  "level": "beginner",
  "frequency_rank": null,
  "senses": [
    {
      "sense_id": "ko-배-2-s1",
      "order": 1,
      "gloss_en": ["pear"],
      "definition_en": "A round, juicy fruit with yellowish-brown skin.",
      "krdict_sense_ref": 1,
      "usage_note": null,
      "register": "neutral",
      "examples": [
        {
          "ex_id": "ko-배-2-s1-e1",
          "type": "sentence",
          "ko": "이 배 정말 달아요.",
          "en": "This pear is really sweet.",
          "speech_level": "haeyo",
          "target_span": [2, 3],
          "source": "original",
          "license": "proprietary",
          "checks": {
            "morph_match": true,
            "sense_agree": true,
            "backtrans_ok": true
          },
          "review": {
            "status": "approved",
            "reviewer": "native_01",
            "date": "2026-11-20"
          }
        }
      ]
    }
  ],
  "related": [{"type": "homograph", "id": "ko-배-1"}],
  "provenance": {"krdict_checked": "2026-11-20", "naver_checked": true}
}
```
Notes:
- Keep `source` and `license` per example (original / tatoeba:ID with CC BY 2.0 FR / krdict with CC BY-SA) so attribution and share-alike can be computed at build time.
- Use `target_span` (character offsets from Kiwi) to highlight the word in its inflected form.
- Dialogue examples: store `ko` as an array of `{speaker, text}` turns.

QA pipeline (solo developer, scriptable):
1. **Skeleton**: pull lemma, homographs, POS, hanja, grade and the sense list from the krdict dump. Keep only senses a conversation learner needs, for example the top 1–3 senses by order plus any that are high frequency.
2. **Gloss**: write English glosses yourself, checked against krdict's English equivalents and Naver (checking only).
3. **Examples**: write or LLM-draft 2–4 per kept sense, in 해요체, short and daily-life.
4. **Automated gates**:
   - Kiwi stem and POS match.
   - Particle and spelling check.
   - Length limit.
   - Speech-level classifier, using Kiwi EF endings such as -어요/-아요/-에요 and -ㅂ니다.
   - Konglish and 당신 blocklist.
   - Duplicate detection.
   - Back-translation similarity.
   - LLM sense-ID agreement, with 2 runs.
5. **Native review queue**: show everything that failed any gate first, then the rest. Have native reviewers approve 100% of shipped items.
6. **Freeze and version**: produce dataset build hashes and a changelog. Let users report errors in the app, and feed reports back into step 5.

### Gaps
- None of the sources validates this schema or pipeline. It is a design proposal.

## Which speech level should examples use for conversation learners?

### Takeaway
I gathered no sourced evidence in this session. The recommendation below rests on standard KFL practice, which I did not verify here.

### Cited Findings
- No sources were retrieved on this question within the tool budget.

### Inferences
- Default to **해요체** (polite informal) for most examples. It is the register learners can safely use with strangers, coworkers and service staff, and most beginner textbooks teach it first.
- Use **합니다체** for formal contexts: announcements, presentations, the military, news, and set phrases like 감사합니다 or 처음 뵙겠습니다.
- Include **반말** only in clearly labelled casual dialogues between friends, or for words that are inherently casual, and tag it explicitly.
- Tag each example with `speech_level` and keep a single dialogue consistent.

### Gaps
- No citation was found for textbook speech-level ordering (e.g., the Sejong Korean or Seoul National University textbooks) or for KFL research on register in learner dictionaries. A follow-up search is needed.
