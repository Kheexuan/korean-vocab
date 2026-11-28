# Learning Science for a Korean Vocabulary Widget App (Passive Widget Exposure + Active Review)

Research date: 2026-11-28. Items marked "[background, not fetched]" are well-known facts I am stating from prior knowledge. I did not re-verify them against a fetched page in this session, so the report writer should treat them as lower-confidence.

## 1. Spaced repetition algorithms (SM-2, Leitner, FSRS) and open-source implementations

### Takeaway
FSRS is the best-performing open scheduler on the largest public benchmark. FSRS-6 (21 parameters) is the version shipped in Anki as of mid-2026. FSRS-7 (34 parameters, fractional intervals, separate short-term and long-term memory curves) is "the newest version" in the benchmark and is already the default in ts-fsrs v6, but it had not shipped in official Anki by mid-2026. Permissively licensed ports exist for TypeScript, Python, Rust, Swift, Go and Dart (MIT or BSD-3), so the app can use FSRS directly. SM-2 and Leitner are only worth considering as fallbacks.

### Cited Findings
**Benchmark (open-spaced-repetition/srs-benchmark)**
- The benchmark describes FSRS-7 as "the newest version," with 34 parameters. Variants such as "FSRS-7 recency, 100 epochs" are benchmarked. — [srs-benchmark](https://github.com/open-spaced-repetition/srs-benchmark)
- Results without same-day reviews (mean ± 99% CI; log loss lower is better, RMSE(bins) lower is better, AUC higher is better):
  - FSRS-6: 0.3460 / 0.0653 / 0.7034
  - FSRS-5: 0.3561 / 0.0742 / 0.7010
  - FSRS-4.5: 0.3625 / 0.0764 / 0.6891
  - HLR (Duolingo's half-life regression): 0.4694 / 0.1275 / 0.6369
  - Ebisu v2: 0.4989 / 0.1627 / 0.6051
  - Source: [srs-benchmark](https://github.com/open-spaced-repetition/srs-benchmark)
- Results with same-day reviews: FSRS-6 RMSE(bins) 0.0985, FSRS-5 0.1175, FSRS-4.5 0.1033. — [srs-benchmark](https://github.com/open-spaced-repetition/srs-benchmark)
- The SM-2 run command appears in the README, but the fetched page did not include SM-2 or Leitner result rows. — [srs-benchmark](https://github.com/open-spaced-repetition/srs-benchmark)
- The README gives two different dataset descriptions: "20 thousand people / ~1.7 billion reviews" and "10 thousand users / ~727 million reviews." Evaluation used about 10,000 collections and 349,923,850 reviews (without same-day). — [srs-benchmark](https://github.com/open-spaced-repetition/srs-benchmark)

**How FSRS works (the DSR model: Difficulty, Stability, Retrievability)**
- Parameter counts by version: FSRS-4.5 has 17, FSRS-5 has 19, FSRS-6 has 21, and FSRS-7 has 34 (11 of them for the forgetting curve). — [FSRS wiki: The Algorithm](https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm)
- FSRS-4.5 and FSRS-5 forgetting curve: R(t,S) = (1 + FACTOR·t/S)^DECAY, with DECAY = −0.5 and FACTOR = 19/81. Stability S is defined so that R = 0.9 when t = S. — [FSRS wiki](https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm)
- FSRS-6 makes the decay trainable: R = (1 + factor·t/S)^(−w20), with factor = 0.9^(−1/w20) − 1. — [FSRS wiki](https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm)
- Same-day stability in FSRS-5 is S' = S·e^(w17·(G − 3 + w18)). FSRS-6 multiplies this by S^(−w19), so stability grows faster while it is small and slower once it is large. — [FSRS wiki](https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm)
- FSRS-5 difficulty update: ΔD = −w6·(G − 3); D' = D + ΔD·(10 − D)/9; then mean reversion toward D0(4) using w7. — [FSRS wiki](https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm)
- FSRS-7 changes:
  - It blends a short-term and a long-term forgetting curve: R = (Wshort·Rshort + Wlong·Rlong)/(Wshort + Wlong).
  - It adds a separate short-term stability (initialised at 0.8 × S_long).
  - It supports fractional (sub-day) intervals, which are found iteratively.
  - Failure uses S' = min(S, S_fail).
  - Source: [FSRS wiki](https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm)
- Desired retention trades off against workload. Higher retention means shorter intervals and more reviews, while lower retention means more forgetting and relearning, so the curve has a point of minimum workload. The docs suggest 0.90 as a starting point. — [FSRS wiki: The optimal retention](https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-optimal-retention)
- One forum reply argues that the workload-optimal retention under FSRS-6 is often below 70%. Forum users disagree on this. — [Anki forums](https://forums.ankiweb.net/t/new-best-desired-retention-for-anki-fsrs-5/50662)

**Version status as of 2026**
- In the Anki 26.05 beta thread (May 2026), the answer to a question about the FSRS version was "Still FSRS 6." A June 2026 thread notes that FSRS-7 had no Anki PR yet. Anki's latest releases are 26.08 and 26.08.1, and I could not confirm whether they include FSRS-7. — [Anki 26.05 Beta 1](https://forums.ankiweb.net/t/anki-26-05-beta-1/69707); [When will Anki integrate FSRS-7?](https://forums.ankiweb.net/t/when-will-anki-integrate-fsrs-7/69997); [Anki releases](https://github.com/ankitects/anki/releases)
- ts-fsrs v6 defaults to FSRS-7 and supports FSRS 3, 4, 4.5, 5, 6 and 7. Its README states that "the library version and the FSRS model version are independent." The v6 API is `DefaultScheduler()`, `newCard`, `preview` and `review({card, grade: Rating.Good, now})`. It requires Node >= 24. — [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs)
- haskell-fsrs is published as an FSRS-7 implementation. — [Hackage](https://hackage-content.haskell.org/package/haskell-fsrs)

**Implementations and licenses** (versions from [awesome-fsrs](https://github.com/open-spaced-repetition/awesome-fsrs); licenses and last-push dates from the GitHub API, queried 2026-11-28)

| Library | Language | FSRS version | License | Last push |
|---|---|---|---|---|
| ts-fsrs | TypeScript | v3–v7 | MIT | 2026-11-27 |
| py-fsrs | Python | v6 (scheduler + optimizer) | MIT | 2026-11-13 |
| fsrs-rs | Rust | v6–v7 (scheduler + optimizer) | BSD-3-Clause | 2026-11-23 |
| swift-fsrs | Swift | v5–v6 | MIT | 2026-11-12 |
| go-fsrs | Go | v5–v6 | MIT | 2026-11-26 |
| dart-fsrs | Dart | v4.5 | MIT | 2025-06-20 (stale) |
| FSRS-Kotlin | Kotlin | v6 | No SPDX license detected by the API | 2025-08-07 |
| android-fsrs | Kotlin | v4 | MIT | 2023-10-17 (stale) |

- Other ports listed include rs-fsrs (Rust v5), with bindings for Java, C, Node.js and Python, and fsrs-browser (fsrs-rs compiled for browsers). The ts-fsrs repo also contains a Rust binding that runs the optimizer in Node.js, browsers and Cloudflare Workers. — [awesome-fsrs](https://github.com/open-spaced-repetition/awesome-fsrs)

**SM-2 and Leitner** [background, not fetched]
- SM-2 (Wozniak, 1987) keeps an "ease factor" per item, starting at 2.5 with a floor of 1.3. Intervals run 1 day, then 6 days, then the previous interval × EF. Grades from 0 to 5 adjust EF, and a grade below 3 resets the item. — [SuperMemo SM-2 description](https://super-memory.com/english/ol/sm2.htm)
- In the Leitner system, cards move up one box when answered correctly and back to box 1 when missed. Each box has a fixed, increasing review period. It involves no per-item memory modelling.

### Inferences
- The widget's core platforms are iOS (WidgetKit) and Android (Glance/AppWidget). Two ways to use FSRS there:
  - Use swift-fsrs (MIT) on iOS. On Android, either port the roughly 200-line scheduler or check FSRS-Kotlin's license before using it.
  - Use fsrs-rs (BSD-3) through FFI for parity across platforms and to run the optimizer on the device.
- Using FSRS-6 is the safe choice. FSRS-7 adds fractional intervals, which suit many short glances and same-day reviews, but its ports are fewer and newer.
- With default parameters, FSRS works well before personalisation. After a user has a few hundred reviews, run the optimizer (py-fsrs, fsrs-rs or the ts-fsrs binding) to fit parameters for that user.

### Gaps
- SM-2 and Leitner benchmark numbers were not retrieved. The README omits SM-2 result rows.
- I did not open FSRS-Kotlin's license file. The GitHub API returned no SPDX ID.
- Whether Anki 26.08 ships FSRS-7 is unconfirmed.

## 2. Passive exposure vs active recall: does seeing a word on the home screen help?

### Takeaway
Retrieval practice reliably beats re-exposure. Meta-analyses put the benefit at about g = 0.5–0.7, and it grows over longer retention intervals. Incidental exposure does produce some learning, but it is slow and needs many encounters. No controlled study I found measured long-term retention from passive home-screen or lock-screen word display. The best field evidence shows that embedding tasks into unlocks or notifications increases how much people practise. So a glance should work as a prompt to retrieve the meaning, not as a substitute for retrieval.

### Cited Findings
- Karpicke and Roediger (2008): 40 students learned 40 Swahili–English pairs over alternating study and test periods. Items that kept being tested were retained far better than items that were only restudied after first recall. Repeated studying "seem[ed] to produce no additional benefits," as summarised in [Soderstrom & Bjork](https://sites.lifesci.ucla.edu/psych-bjorklab/wp-content/uploads/sites/13/2016/11/soderstorm_kerr.pdf) and the [supporting materials](https://learninglab.psych.purdue.edu/downloads/2008/2008_Karpicke_Roediger_ScienceSupportingMaterial.pdf). A within-subject replication by Soderstrom and Bjork questioned whether spacing confounds explain the restudy null. I did not retrieve its outcome.
- Rowland (2014) meta-analysis (Psychological Bulletin; 61 studies): testing beats restudy, about g = 0.50, and the effect is larger after retention intervals of more than one day (about g = 0.69). Recall tests produce larger benefits than recognition tests, which supports "effortful processing." — [PubMed](https://pubmed.ncbi.nlm.nih.gov/25150680/). The effect sizes come from secondary summaries; verify them against the paper.
- Adesope, Trevisan and Sundararajan (2017) meta-analysis (Review of Educational Research, 87(3)): 272 effect sizes; practice tests beat restudy and every other comparison, about g = 0.70. Multiple-choice was reported to be at least as effective as recall in some analyses, and the benefit was larger when practice and final test formats matched. — [WSU PDF](https://education.wsu.edu/documents/2018/01/rethinking-use-tests.pdf/). Article counts differ between secondary sources (118 vs 188).
- Incidental learning from exposure:
  - Uchihara, Webb and Yanagisawa (2019) meta-analysis: the number of encounters correlates with vocabulary learning at r = .41, but repetition explains only about 17% of the variance, and gains taper after about 20 encounters. — [Cambridge/ProQuest summaries](https://www.cambridge.org/core/product/E38E3468FD2090B1FA3051051DE8E70C)
  - Webb (2007) is cited as showing that about 10 encounters let learners acquire several aspects of word knowledge. This comes from a secondary citation. — [same results](https://www.proquest.com/docview/2799016991)
  - Webb, Uchihara and Yanagisawa (2023), meta-analysis of 24 studies: only about 17% of target words were learned from reading, 15% from listening and 13% from reading while listening. — [Cambridge](https://cambridge.org/core/services/aop-cambridge-core/content/view/S0261444822000507)
- Schneegass, Sigethy, Eiband and Buschek (MuC'21; arXiv 2109.07944) ran a 3-week within-subject field study comparing three designs:
  - UnlockApp: a vocabulary task at each device unlock.
  - NotificationApp: an always-visible status-bar notification, with the lesson started by the user.
  - StandardApp: a conventional app.
  - Unlock and notification integration increased the number of answers compared with the standard app. Preferences varied between individuals, and there was a trade-off between exposure and interruption. The abstract reports no retention data. — [arXiv](https://arxiv.org/abs/2109.07944)
- Claims online that widgets drive "subliminal retention" or "~80 exposures a day" come from app-vendor marketing and cite no studies. A vendor article also notes that widgets largely cannot take input, which limits them as a recall tool. — [search summary of vendor pages, e.g. lemingle.com](https://lemingle.com/blog/active-vs-passive-review); [glancealot.app](https://glancealot.app/articles/vocabulary-lock-screen-widget-apps/)
- Cepeda et al. (2008), more than 1,350 participants: final recall first rises and then falls as the gap between study sessions grows. The optimal gap is about 20–40% of the retention interval for a 1-week test and about 5–10% for a 1-year test. — [PubMed](https://pubmed.ncbi.nlm.nih.gov/19076480/); [PDF](https://www.evullab.org/pdf/CepedaVulRohrerWixtedPashler-PS-2008.pdf)

### Inferences
- Design the widget as a recall prompt:
  - Show Korean only (Hangul plus optional romanisation or audio). The user tries to recall the meaning, then taps or uses an interactive widget to reveal it and self-grade. iOS 17+ and Android support interactive widget buttons.
  - Treat a self-graded reveal as an FSRS review.
  - Treat a passive glance with no grade as exposure, not a review. Log it, but do not let it advance FSRS stability.
- Showing the L1 meaning alongside the word turns the glance into restudy, the condition that underperformed in Karpicke and Roediger. If both sides are shown, show them for new or learning cards only (initial encoding), and hide the meaning for due reviews.
- Widget refresh budgets limit how often the displayed card can change. iOS WidgetKit timelines are budgeted, so in-widget "drill" loops are impractical. Choose cards from the due queue: prefer items with predicted R near the target retention (due or nearly due), or new items in their first-day learning steps.
- Many glances in one day add little because spacing matters. Rotating several cards and avoiding repeated hours of the same word fits the Cepeda pattern better.

### Gaps
- I found no peer-reviewed study measuring retention gains from passive home-screen or lock-screen display alone. The arXiv field study measured engagement only.
- The exact Karpicke and Roediger percentages were not retrieved. The commonly cited figures are about 80% vs about 36% one week later [background, not fetched].
- Mere-exposure (Zajonc) research concerns liking and familiarity, not recall. I did not retrieve sources specific to L2 learning.

## 3. New words per day, review load, interleaving, images, audio, example sentences

### Takeaway
None of the sources I found give a single evidence-based "N new words per day." Review load scales with new cards per day and desired retention, and FSRS simulators can estimate it. Related evidence:
- Spacing and retrieval matter most.
- Introducing semantically similar words together (colours, body parts) may cause interference, though findings are mixed. Thematic grouping is safer.
- Comprehension needs large vocabularies, so frequency-ordered coverage counts more than clever presentation.

### Cited Findings
- In FSRS, desired retention drives workload, with a workload-minimising optimum. Anki's simulator predicts daily load for a given setting, and its "approximate workload" multiplier ran about 30% off the simulation for one user. — [FSRS wiki](https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-optimal-retention); [Anki forum](https://forums.ankiweb.net/t/questions-about-approximate-workload-when-changing-desired-retention/63860)
- Semantic clustering:
  - Tinkham (1993, 1997): semantically clustered sets (all fruits) were harder to learn than unrelated words, while thematic clusters ("frog": green, pond, swim, hop) were easier. — [IDEALS](https://ideals.illinois.edu/items/19069)
  - Erten and Tekin (2008), 54 EFL children: about 55% of unrelated words were recalled vs about 44% of semantically related words, a significant difference. — [JALT summary](https://jalt-publications.org/sites/default/files/pdf-article/38.5tlt_sig9.pdf)
  - Ishii (2015) found no difference. Later reviews say there is no consensus, and an SSLA 2018 study tested whether spacing reduces the interference. — [Cambridge SSLA](https://resolve.cambridge.org/core/journals/studies-in-second-language-acquisition/article/effects-of-massing-and-spacing-on-the-learning-of-semantically-related-and-unrelated-words/F58BA8D70385603B9C42E408BFCB8A10)
- Nation (2006): 98% text coverage (1 unknown word in 50) needs about 8,000–9,000 word families for written text and 6,000–7,000 for spoken English. Other research suggests 95% coverage (about 2,000–3,000 families) may suffice for listening. — [Nation 2006 PDF](https://www.wgtn.ac.nz/__data/assets/pdf_file/0018/1626120/2006-How-large-a-vocab.pdf); [Schmitt, Cobb et al.](https://www.lextutor.ca/cover/papers/schmitt_cobb_etal_2015.pdf)
- Adesope et al. (2017): practice benefits are larger when the practice format matches the final-use format. This suggests also testing Korean recall from English (production), not only recognition. — [WSU PDF](https://education.wsu.edu/documents/2018/01/rethinking-use-tests.pdf/)

### Inferences
- Default to about 5–10 new words per day in a widget-first app, and let the user adjust it. With FSRS at 0.9 retention, steady-state reviews commonly run around 5–10× the daily new-card count. That ratio is a community rule of thumb with no source here, so confirm it with the FSRS simulator (fsrs-rs and py-fsrs include simulators).
- Do not introduce a whole semantic set (for example 10 colour words) on the same day. Spread near-synonyms and same-category items over days, or group by theme or scenario ("at a café").
- Use audio for every word. Hangul spelling does not transparently encode pronunciation because of sound-change rules. That claim is general Korean linguistics, not sourced here.
- Use images only for concrete nouns. Add an example sentence on the reveal or back side to supply context and collocation.

### Gaps
- I found no controlled study establishing an optimal number of new words per day.
- The dual-coding search (pictures vs translation in L2 vocabulary) returned nothing usable. Paivio's dual coding theory and studies of picture glosses (for example the SSLA glossing meta-analysis surfaced in search) were not fetched.
- I did not retrieve interleaving research specific to vocabulary, beyond the semantic-clustering literature.

## 4. Korean-specific considerations

### Takeaway
Sino-Korean words make up roughly half or more of the dictionary lexicon, with estimates ranging from 30% to 70% by method. Teaching recurring Sino-Korean morphemes (for example 학 學 "study" in 학교, 학생, 대학) is a known lever. NIKL's roughly 6,000-word frequency and difficulty list is the standard ordering source. Points I could not source (Hangul first, honorifics, English loanwords) are listed under Gaps.

### Cited Findings
- Estimates of the Sino-Korean share:
  - NIKL's standard dictionary puts it at about 50–57%, concentrated in academic, government and science vocabulary. Estimates overall range from 30% to 70%, and the share in everyday usage is lower than the dictionary share. — [Wikipedia: Sino-Korean vocabulary](https://en.wikipedia.org/wiki/Sino-Korean_vocabulary)
  - Sohn's tables show Sino-Korean rising from 52% (1947 dictionary) to 65% (2006), native words falling from 45% to 30%, and loanwords staying around 3–5%. — [Indiana University Korean course page](https://korean.sitehost.iu.edu/E305/vocabmakeup%25.html)
- Sino-Korean words are built from morphemes based on Chinese characters. Knowing Hanja roots helps learners grasp etymology and expand vocabulary. — [Wikipedia](https://en.wikipedia.org/wiki/Sino-Korean_vocabulary)
- NIKL's list of about 6,000 common words is ranked by frequency and difficulty, starting with 것 and 하다. It is widely redistributed (for example by TOPIK Guide) but is not an official TOPIK syllabus. Spam pages claim a "2027 TOPIK revision" and should be ignored. — [Cambridge Language Centre](https://www.langcen.cam.ac.uk/resources/langk/data/ko_113.html); [TOPIK Guide](https://www.topikguide.com/?p=850)

### Inferences
- Order new words by NIKL frequency and level, starting with A-grade items.
- Add a "morpheme family" link on the reveal side for Sino-Korean words. For example, when the user learns 학생, show 학교 and 대학 as siblings that are already known or coming up. This also implements thematic and morphological grouping rather than semantic-set grouping (see section 3).
- Tag each word's origin (native, Sino-Korean or loanword) so the UI can surface loanwords (for example 컴퓨터, 커피) early. They are easy wins for English speakers.
- Store verbs and adjectives in dictionary form (-다). Show one polite form (-아요/어요) in the example sentence, because beginners mostly use the polite speech level.
- Gate the widget on Hangul reading ability (for example a short Hangul onboarding module) and default to no romanisation, with an optional toggle.

### Gaps
- I found no empirical study on whether learning Hangul first improves vocabulary retention. The recommendation rests on expert and pedagogical consensus and was not sourced.
- I did not retrieve research on teaching honorific and speech levels in vocabulary apps.
- I did not retrieve corpus counts of English-origin loanwords (cognates for English speakers). The only figure found is the 3–5% loanword share above.
- I did not find the official NIKL download URL. The list is available via third parties.

## 5. Gamification and habit features (streaks, notifications)

### Takeaway
Streaks and notifications clearly increase daily return and self-reported motivation. Rigorous evidence that they improve learning outcomes is lacking, and there are documented misuse patterns: gaming streaks with easy lessons, and loss-aversion anxiety. For an SRS widget, the habit to reward is "cleared today's due reviews," not raw time or XP.

### Cited Findings
- Duolingo says it designs the streak around habit research and loss aversion. This is a company source describing intent, not measured outcomes. — [Duolingo blog](https://blog.duolingo.com/how-duolingo-streak-builds-habit)
- In a survey of adult Spanish-speaking Duolingo users, the streak, points, leagues and levels were the most noticed elements and influenced motivation, consistency and engagement. The sample was non-probabilistic. — [Universidad Siglo 21 repository](https://repositorio.21.edu.ar/bitstreams/d2e2d14e-48d1-4484-8018-ee81adfda8fd/download)
- A continued-use study found that the streak, unlike habit, is not significantly driven by perceived learning value. — [Taylor & Francis (CALL)](https://informahealthcare.com/doi/full/10.1080/09588221.2021.1933540)
- A systematic review of Duolingo research concluded that the interactions between gamification elements and learning outcomes are understudied. — [Lund student paper / search summary](https://lup.lub.lu.se/student-papers/record/9238652/file/9238707.pdf)
- A qualitative case study documents "gamification misuse" in a language-learning app. I saw only the title and abstract-level information. — [arXiv 2203.16175](https://arxiv.org/pdf/2203.16175)
- Practitioner commentary notes that users speed-run easy lessons to protect a streak. This is opinion. — [DEV Community](https://dev.to/pocket_linguist/why-duolingos-gamification-works-and-when-it-doesnt-1d4)
- Embedding tasks in unlocks and notifications raised engagement, at the cost of interruption, and preferences were individual. — [Schneegass et al., arXiv](https://arxiv.org/abs/2109.07944)

### Inferences
- Tie the streak to "due reviews cleared," or to "at least N active recalls," so it cannot be satisfied by passive glances. Offer streak freezes or grace days to limit loss-aversion stress.
- Keep notifications sparse, at most one a day, timed to when reviews are due. Make interruptive modes opt-in, since preferences vary.
- Do not reward adding more new cards. Future review debt is the main reason users abandon SRS. Show a forecast of upcoming review load instead, which FSRS can compute.

### Gaps
- I found no randomised controlled trial isolating the effect of streaks on vocabulary retention.
- I did not retrieve Duolingo's published experiments, such as the streak-freeze A/B results or the HLR paper (Settles & Meeder, 2016).
