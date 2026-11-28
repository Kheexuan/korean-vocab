# Korean Vocabulary Data Sources, Licensing, Audio and Romanization (for a commercial vocab app)

Research date: 2026-11-28. About 18 tool calls. Several official pages (Google TTS English pricing, Azure pricing amounts, PyPI korean-romanizer, AnkiWeb terms) did not render for the fetch tool. Those items are flagged as gaps or unverified.

## NIKL (국립국어원) resources: Basic Korean Dictionary API, learner vocabulary list, Standard Dictionary / Urimalsaem

### Takeaway
NIKL is the strongest legal foundation for a commercial app. The text of the Basic Korean Dictionary (krdict) is CC BY-SA 2.0 KR, which allows commercial use but requires attribution and share-alike. The 5,965-word learner vocabulary list is KOGL Type 1 (attribution only, commercial use allowed). The big exceptions are pronunciation audio and multimedia, which are NOT covered by the open license, and example sentences quoted from published works or newspapers.

### Cited Findings
- **krdict copyright policy.** Unless stated otherwise, site materials are CC BY-SA 2.0 Korea. Anyone may use them, including commercially, without special permission, under attribution (저작자 표시) and share-alike (동일조건변경허락) conditions: a modified work must be distributed under the same license. — [krdict copyright policy](https://krdict.korean.go.kr/kor/kboardPolicy/copyRightTermsInfo)
- **krdict multimedia exception.** Images, video, music, sound and **pronunciation files** are excluded from the base license. Each file has its own commercial-use and modification settings. — [krdict copyright policy](https://krdict.korean.go.kr/kor/kboardPolicy/copyRightTermsInfo)
- **krdict Open API basics.**
  - Endpoints are `https://krdict.korean.go.kr/api/search` and `/api/view`.
  - Every request needs a 32-character hex `key`, obtained by registering with an email address.
  - The cap is **50,000 calls per day** (error 010 when exceeded).
  - Translations cover 11 languages, selected with `trans_lang`: English, Japanese, French, Spanish, Arabic, Mongolian, Vietnamese, Thai, Indonesian, Russian and Chinese.
  - Responses include example sentences (`part=exam`), a pronunciation field, and a `word_grade` field with three levels (초급, 중급, 고급). Searches can filter by level.
  - The page also links a "사전 전체 내려받기" (download full dictionary) option.
  - Source: [krdict Open API info](https://krdict.korean.go.kr/kor/openApi/openApiInfo)
- **API registration terms.** You must read and agree to the copyright policy before using the API. — [krdict Open API registration](https://krdict.korean.go.kr/kor/openApi/openApiRegister) (via search snippet)
- **Scope of the CC BY-SA release.** NIKL has distributed the data of krdict, the Standard Korean Language Dictionary (표준국어대사전) and Urimalsaem (우리말샘) under CC BY-SA 2.0 KR since 2019-03-11. This comes from a third-party FOSS repository, not NIKL itself. — [spellcheck-ko/korean-dict-nikl](https://github.com/spellcheck-ko/korean-dict-nikl)
- **Full XML downloads.**
  - krdict: an XML ZIP from "사전 전체 내려받기".
  - stdict and Urimalsaem: log in, then go to 내 정보 관리 → 사전 내려받기 → 전체 내려받기.
  - Source: [korean-dict-nikl](https://github.com/spellcheck-ko/korean-dict-nikl)
- **Caveat on example sentences.** Examples taken from published works or newspapers may be used only for reporting, criticism, education or research under fair use, and are "not open source". — [korean-dict-nikl](https://github.com/spellcheck-ko/korean-dict-nikl)
- **Caveat on audio.** Pronunciation files linked from NIKL sites cannot be redistributed. This includes files from the Naver Cultural Foundation (URLs containing "naver") and other pronunciation files (as of July 2019). — [korean-dict-nikl](https://github.com/spellcheck-ko/korean-dict-nikl)
- **Urimalsaem license.** Its content is CC BY-SA 2.0 KR unless otherwise specified, and commercial use is allowed with attribution. — [Wikipedia: Urimalsaem](https://en.wikipedia.org/wiki/Urimalsaem). A Hugging Face dataset card points to the official policy page at https://opendict.korean.go.kr/service/copyrightPolicy. — [HF woori_spring_dict README](https://huggingface.co/datasets/hac541309/woori_spring_dict/blob/main/README.md?code=true)
- **Scale.** Urimalsaem launched in 2016 with about 1 million entries: the roughly 500k entries of 표준국어대사전 plus about 500k new everyday, regional and technical terms. — [Newsis 2016](https://mobile.newsis.com/view/NISX20160928_0014415310)
- **Learner vocabulary list (한국어 학습용 어휘 목록).**
  - Released by NIKL in May 2003, with **5,965 words**: Level A 982, Level B 2,111, Level C 2,872.
  - Each entry has a frequency rank (from the 2002 현대 국어 사용 빈도 조사), the word, part of speech, a short gloss or example, and its level.
  - Files come in Excel, TXT and HWP formats.
  - License: **KOGL (공공누리) Type 1**, so the list can be reused, including commercially, with source attribution.
  - Source: [NIKL English download page](https://www.korean.go.kr/front_eng/down/down_02V.do?etc_seq=70)
- **Release date conflict.** Korean Wiktionary dates the same list to December 2004, while the official page says 2003. — [ko.wiktionary appendix](https://ko.wiktionary.org/wiki/%EB%B6%80%EB%A1%9D:%EC%9E%90%EC%A3%BC_%EC%93%B0%EC%9D%B4%EB%8A%94_%ED%95%9C%EA%B5%AD%EC%96%B4_%EB%82%B1%EB%A7%90_5800)
- **KOGL types.** Type 0 is unconditional, Type 1 requires attribution only, and Types 2 and above restrict commercial use and/or modification. — [Korea Copyright Commission KOGL guide](https://www.copyright.or.kr/gov/nuri/guide/index.do) (via search summary)

### Inferences
- **Best MVP base.** Use the NIKL 5,965-word list (KOGL-1) for headwords and A/B/C levels. Enrich it with krdict entries (CC BY-SA 2.0 KR) for English glosses, krdict's own beginner/intermediate/advanced grade, and definitions.
- **What share-alike means for the app.** It likely applies to the derived dictionary *dataset*, not the app's code. The practical approach is to ship the krdict-derived content under CC BY-SA 2.0 KR (for example, a "data licensed CC BY-SA" notice plus attribution to 국립국어원 한국어기초사전) and keep code proprietary. This is an inference; get legal review if the business model depends on keeping the dataset closed.
- **Data, not live API.** Use the bulk XML download rather than the live API, which has a 50k/day cap and is unsuitable as a production backend. Pre-process the data offline.
- **Exclude NIKL audio, and filter examples.** Do not use NIKL pronunciation audio. Filter krdict examples to drop those quoted from published or newspaper sources. krdict's 용례 are largely editor-written, but each example must be checked; the XML may or may not mark provenance.

### Gaps
- I could not confirm whether the krdict XML tags example sentences by source (editor-written vs. quoted).
- I did not find the Standard Dictionary / Urimalsaem Open API daily call limit or key terms. The search returned only unrelated APIs.
- I did not check whether NIKL has published a newer learner vocabulary list. A 2025 MCST/NIKL tender for vocabulary teaching materials was mentioned, but not verified.

## TOPIK vocabulary lists

### Takeaway
I found no official public TOPIK vocabulary list from NIIED (국립국제교육원). The "TOPIK lists" online are third-party compilations with unclear or no licenses. Treat them as commercially unsafe to copy; use NIKL grading instead.

### Cited Findings
- The search turned up no official NIIED TOPIK word list. TOPIK Guide, Ling-app, Migii and Learning-Korean all publish their own lists. — [TOPIK Guide](https://www.topikguide.com/complete-topik-vocabulary-list/), [Migii TOPIK 6000](https://migii.net/en/blog/topik-6000-words), [Ling-app](https://ling-app.com/blog/topik-1-vocabulary-list/)
- TOPIK Guide's beginner list comes from a 2011 research paper by Angela Lee-Smith and Danielle Ooyoung Pyun analyzing TOPIK beginner vocabulary. No license is stated. — [TOPIK Guide](https://www.topikguide.com/topik-beginner-level-vocabulary-list-with-meanings/)
- TOPIK Guide also mentions a "6000 common Korean words" frequency list by NIKL, which is the NIKL learner list, not a TOPIK list. — [TOPIK Guide](https://www.topikguide.com/?p=526)

### Inferences
- "TOPIK level" labels in an app should be described as approximate, for example derived from NIKL A/B/C or krdict 초/중/고 grades. Do not copy third-party TOPIK lists.
- A single English word list is probably not copyrightable on its own, but curated selections plus glosses can be protected as compilations. This is an inference; seek legal advice.

### Gaps
- I did not check topik.go.kr directly for any published vocabulary guidance or terms.

## Open datasets: Wiktionary/Kaikki, Tatoeba, frequency lists, Anki decks, Hugging Face

### Takeaway
Tatoeba sentences (CC BY 2.0 FR by default, some CC0) are commercially usable with attribution. Kaikki's Korean extract is a convenient Wiktionary dump that inherits Wiktionary's CC BY-SA terms. Anki shared decks and many Hugging Face derivatives carry high or unclear licensing risk.

### Cited Findings
- **Tatoeba sentences.** The default license is **CC BY 2.0 FR**, with attribution to the sentence author. Contributors can license sentences individually (the terms mention CC0). If a sentence has several licenses, you may pick one. — [Tatoeba terms of use](https://tatoeba.org/en/terms_of_use)
- **Tatoeba audio.** Licenses vary per contributor. BY is the baseline, some audio is under non-CC licenses, and some is contributed with a "non-marketing" condition (must not be sold or marketed). — [Tatoeba terms of use](https://tatoeba.org/en/terms_of_use)
- **Tatoeba in practice.** Korean sentences are not sorted by difficulty, and the search filters cover only length and date. — [Tatoeba wall thread](https://tatoeba.org/en/wall/show_message/39500)
- **Tatoeba-derived datasets.** A Hugging Face jpn-kor Tatoeba-Challenge derivative is labeled **CC BY-NC-SA 4.0**, which is more restrictive than the source. — [HF sappho192/Tatoeba-Challenge-jpn-kor](https://huggingface.co/datasets/sappho192/Tatoeba-Challenge-jpn-kor/blob/main/README.md?code=true)
- **Kaikki.**
  - It offers a Korean Wiktionary edition extract: `ko-extract.jsonl` (188.3 MB, 25.6 MB gzipped), plus log and error files.
  - The rawdata page names no license and only asks academic users to cite Ylonen (LREC 2022).
  - Source: [Kaikki raw data](https://kaikki.org/dictionary/rawdata.html)
- **Wiktionary text license.** Korean Wiktionary content is under CC BY-SA 3.0 Unported and GFDL. — [ko.wiktionary copyright notice](https://ko.wiktionary.org/wiki/%EC%9C%84%ED%82%A4%EB%82%B1%EB%A7%90%EC%82%AC%EC%A0%84:%EC%A0%80%EC%9E%91%EA%B6%8C) (via search summary)
- **Hugging Face dictionary dumps.** There are HF dumps of NIKL dictionaries (for example, Urimalsaem), and their cards say they follow the original CC BY-SA 2.0 policy. — [HF woori_spring_dict](https://huggingface.co/datasets/hac541309/woori_spring_dict/blob/main/README.md?code=true)

### Inferences
- **Kaikki data.** Treat it as CC BY-SA (inherited from Wiktionary). The English Wiktionary extract, not just the ko-edition extract, likely contains the English glosses most useful for learners. Verify which extract to use.
- **Anki shared decks.** These are high risk. Many are scraped from copyrighted textbooks, TOPIK books, or apps like Naver/Memrise, and include unlicensed audio. Avoid them as data sources. (This is an inference; the AnkiWeb terms page did not load.)
- **Hugging Face datasets.** Licenses vary. Always trace a dataset to its upstream license, because derivatives may be stricter (NC) or mislabeled.
- **Frequency ranks.** NIKL's 2002 frequency ranks are already embedded in the learner list (KOGL-1). Modern subtitle-based frequency lists (for example, OpenSubtitles-derived or wordfreq) could re-rank words, but their licensing was not verified here.

### Gaps
- I did not obtain the current count of Korean sentences on Tatoeba, or the share with English translations.
- I did not verify the AnkiWeb terms (the page did not render), or the licenses of the wordfreq and OpenSubtitles frequency lists.

## Audio: native recordings vs. TTS

### Takeaway
Pre-generating cloud TTS audio is the cheapest legally clear option. Amazon Polly explicitly allows caching and replaying output. Forvo is unsuitable for bundling: it uses a proprietary license and reportedly forbids caching. NIKL pronunciation audio is not openly licensed.

### Cited Findings
- **Amazon Polly pricing** (per 1M characters): Standard $4, Neural $16, Long-Form $100, Generative $30. — [AWS Polly pricing](https://aws.amazon.com/polly/pricing/)
- **Amazon Polly free tier.** Standard: 5M characters per month. Neural: 1M characters per month for the first 12 months. Generative: 100k characters per month for 12 months. — [AWS Polly pricing](https://aws.amazon.com/polly/pricing/)
- **Amazon Polly caching.** The pricing page states "you can cache and replay Amazon Polly's generated speech at no additional cost." — [AWS Polly pricing](https://aws.amazon.com/polly/pricing/)
- **Google Cloud TTS.**
  - Chirp 3: HD costs $30 per 1M characters, with the first 1M characters free. This figure comes from translated mirrors of the pricing page.
  - Standard voices have 4M free characters per month.
  - Gemini TTS is billed per token, and some preview rates change after 2026-12-31.
  - Source: [Google Cloud TTS pricing](https://cloud.google.com/text-to-speech/pricing), [es-419 mirror](https://cloud.google.com/text-to-speech/pricing?hl=es-419)
- **Azure Speech.** The free tier (F0) gives 0.5M characters per month for Neural TTS. Neural and Neural HD are billed per 1M characters, but the dollar amounts did not render. — [Azure Speech pricing](https://azure.microsoft.com/en-us/pricing/details/cognitive-services/speech-services/)
- **Forvo license.** Forvo moved from CC BY-NC-SA 3.0 to a custom license, around the end of 2019, that heavily restricts copying and redistribution. Recordings are described as the company's exclusive property. — [Wikipedia: Forvo](https://en.wikipedia.org/wiki/Forvo)
- **Forvo API.** Secondary listings describe a $2 non-commercial plan, a ~$28.95/month commercial plan with attribution, audio links valid for 2 hours, and **no caching allowed**. These are low-authority sources and the price figures conflict. — [Wikipedia: Forvo](https://en.wikipedia.org/wiki/Forvo), [itechguides](https://www.itechguides.com/products/forvo/)
- **NIKL and Tatoeba audio.** Neither is under an open license by default. NIKL pronunciation audio has per-file terms ([krdict policy](https://krdict.korean.go.kr/kor/kboardPolicy/copyRightTermsInfo)), and Tatoeba audio terms vary per contributor ([Tatoeba terms](https://tatoeba.org/en/terms_of_use)).

### Inferences
- **Cost estimate.** 6,000 words at about 3 characters each is roughly 18k characters. Adding 2 example sentences per word at about 20 characters each brings the total to roughly 250k–300k characters. That fits inside most free tiers, or costs under $10 even on $30/1M voices. Cost is negligible, so voice quality and the right to store the audio are what matter.
- **Storage terms.** Polly explicitly permits caching and replay. For Google and Azure, the service terms on storing and redistributing generated audio inside a shipped app should be checked before choosing them. I did not verify those terms.
- **On-device TTS.** iOS AVSpeechSynthesizer (Korean voices such as Yuna) and Android TTS cost nothing and carry no redistribution issues, because audio is generated at runtime. However, quality and voice availability vary by device. A sensible fallback is pre-generated cloud audio for words and sentences, with on-device TTS for user-generated text. (This is based on general knowledge and is not verified here.)
- **Korean voice names.** The Polly Korean voice is "Seoyeon"; Azure has voices such as ko-KR-SunHiNeural and InJoonNeural; Google has ko-KR Neural2, WaveNet and Chirp 3 HD voices. These names are from general knowledge and should be verified on each vendor's voice list.

### Gaps
- I did not obtain the English Google pricing table, or Azure's dollar amounts per 1M characters.
- I did not verify the Google or Azure terms on persistent storage and bundling of synthesized audio.
- I did not verify Forvo's terms first-hand; only secondary sources were available.

## Romanization: Revised Romanization and libraries

### Takeaway
Correct Revised Romanization (RR) is based on pronunciation, not spelling. For example, 같이 is pronounced [가치] and romanized gachi. A pipeline should therefore run Hangul through a G2P step (g2pK, Apache-2.0) before applying RR transliteration, or pre-compute romanization offline and spot-check it.

### Cited Findings
- **g2pK.**
  - License: Apache-2.0. Dependencies: jamo, python-mecab-ko, konlpy, nltk.
  - It uses Mecab for context-aware pronunciation (for example, the two senses of 신고 are pronounced 신꼬 vs. 신고).
  - It has prescriptive and descriptive modes, an `idioms.txt` file for exceptions, and spells out numerals by context.
  - Example: 맑았는데 → 말간는데.
  - Source: [Kyubyong/g2pk](https://github.com/Kyubyong/g2pk)
- **g2pkk** is a cross-platform (Windows-friendly) fork listed as Apache-2.0. — [harmlessman/g2pkk](https://github.com/harmlessman/g2pkk)
- **Other G2P tools.** Alternatives include KoG2P and SMART-G2P. — [KoG2P](https://github.com/scarletcho/KoG2P), [SMART-G2P](https://github.com/SMART-TTS/SMART-G2P)
- **krdict pronunciation field.** krdict already returns a pronunciation field (표준 발음) per entry. — [krdict Open API info](https://krdict.korean.go.kr/kor/openApi/openApiInfo)

### Inferences
- **Recommended romanization approach.**
  1. For headwords, take krdict's standard pronunciation (for example, [가치]).
  2. Apply a simple RR jamo-to-Latin mapping to that pronunciation.
  3. Use g2pK only for example sentences.
  This avoids G2P errors on single words.
- **Library caveats.** Libraries like korean-romanizer and hangul-romanize reportedly apply some RR assimilation rules, but coverage is incomplete. I could not verify their licenses or behavior because the PyPI page failed to load.
- **RR rules from general knowledge, not fetched here.** Tense consonants, aspiration and nasalization appear in romanization, but tensification (경음화) is not reflected; for example, 압구정 is Apgujeong. Word-final ㄱ/ㄷ/ㅂ become k/t/p.

### Gaps
- I did not fetch the official RR rules page (korean.go.kr 로마자 표기법).
- I did not verify the licenses or accuracy of korean-romanizer and hangul-romanize.

## LLM-generated example sentences

### Takeaway
No sources were researched for this question within the call budget. The points below are reasoned inferences only.

### Inferences
- LLM-written sentences avoid the copyright problems of quoted examples and allow level control (use only A-level vocabulary and grammar). Typical failure modes include unnatural collocations, wrong speech level or honorific mixing, particle errors, and English-calque phrasing.
- Recommended controls:
  - Constrain the vocabulary and grammar level in the prompt.
  - Generate several candidate sentences per word.
  - Auto-check that the sentence contains the target word, for example with a Mecab/kiwi morphological analyzer to detect the lemma.
  - Run back-translation as a consistency check.
  - Have a native-speaker reviewer approve every shipped sentence. About 12k sentences for 6k words is a realistic review workload, so plan budget and time for it.
- Check the LLM provider's terms on commercial ownership of outputs. Most major providers assign output rights to the user, but this was not verified here.

### Gaps
- I found no sourced quality benchmarks for LLM-generated Korean learner sentences.

## Recommended data pipeline for a ~2,000–6,000 word MVP

### Takeaway
Build the dataset offline from NIKL bulk data and openly licensed sources, pre-generate TTS audio, and ship with clear CC BY-SA / KOGL / CC BY attributions.

### Inferences (synthesized from the cited findings above)
1. **Headword list.** Use the NIKL 한국어 학습용 어휘 목록 (5,965 words, A/B/C levels, frequency rank; KOGL-1) ([NIKL](https://www.korean.go.kr/front_eng/down/down_02V.do?etc_seq=70)). Take A plus B for a roughly 3,000-word MVP, or the full list for 6k.
2. **Enrichment.** Join to the krdict full XML download (CC BY-SA 2.0 KR) to get senses, English translations, POS, standard pronunciation, 초/중/고 grade, and editor-written examples ([krdict policy](https://krdict.korean.go.kr/kor/kboardPolicy/copyRightTermsInfo), [krdict API](https://krdict.korean.go.kr/kor/openApi/openApiInfo)). Disambiguate homographs by POS plus gloss. Drop examples quoted from publications. Do not use NIKL audio.
3. **Extra examples.** Match Tatoeba kor–eng pairs (CC BY 2.0 FR; keep author IDs for attribution) ([Tatoeba](https://tatoeba.org/en/terms_of_use)). Add LLM-generated sentences where coverage is thin, with native review.
4. **Fallback glosses.** Use Kaikki/Wiktionary (CC BY-SA) for gaps ([Kaikki](https://kaikki.org/dictionary/rawdata.html)).
5. **Romanization.** Apply RR to krdict's pronunciation for headwords, and g2pK (Apache-2.0) for sentences ([g2pK](https://github.com/Kyubyong/g2pk)). Spot-check the output.
6. **Audio.** Batch-generate MP3/Opus with Amazon Polly (caching explicitly allowed) or another neural voice after checking its terms ([Polly](https://aws.amazon.com/polly/pricing/)). This costs about $0–$10 total for MVP scale.
7. **Licensing and attribution.**
   - Add an in-app "Data sources" screen crediting 국립국어원 (한국어기초사전 under CC BY-SA 2.0 KR, and the learner list under KOGL-1) and Tatoeba contributors.
   - Publish the derived dictionary dataset under CC BY-SA 2.0 KR.
   - Keep provenance per record (source, license, author) in the database so non-compliant items can be removed.
8. **Avoid.** Exclude third-party TOPIK lists, Anki shared decks, Forvo audio, NIKL pronunciation audio, and NC-licensed Hugging Face derivatives.

### Gaps
- No legal review was done. The scope of share-alike, as it applies to an app that embeds CC BY-SA data, is the main licensing uncertainty and should be confirmed by counsel.
