# Chinese course: writing guide

For everyone drafting words for the Chinese course (`data/courses/zh/`). The learner reads English
and is learning Mandarin. All content is a draft until a native speaker reviews it.

## The word list

- Words come from the HSK 3.0 (2021) list in `tools/hsk/hsk30-1.tsv`; units are in
  `tools/hsk/hsk1-units.json`. Every word of a unit gets an entry in that unit.
- A word listed twice in HSK (地, 干, 还) is two entries when the readings differ
  (还 hái "still" / 还 huán "give back"; 地 dì "ground" / 地 de "-ly"; 干 gàn "do" / 干 gān "dry").
- Variant pairs are one entry: the short form goes in `forms` (爸爸 with 爸, 有时候 with 有时,
  一些 with 有一些 when it fits).
- `pos` is one of: noun, pronoun, numeral, measure word, verb, adjective, adverb, preposition,
  conjunction, particle, interjection, expression.
- `rom` is the word's pinyin with tone marks, syllables of one word joined (`péngyou`,
  `xǐhuan`, `diànyǐngyuàn`), neutral tone unmarked. Erhua: `wánr`, `yíhuìr` style is **not**
  used: write 一会儿 as `yīhuìr`, 玩儿 as `wánr`, 哪儿 as `nǎr`.
- 一 and 不 are written with their base tones everywhere (`yī`, `bù`), never the changed tone.
  Third-tone changes are not written either (`nǐ hǎo`).
- Apostrophe before a syllable starting with a, o, e inside a word: `Tiān'ānmén`, `nǚ'ér`.

## Meanings and notes

- 1–3 short English glosses per meaning, most common first. Verbs start with "to": "to eat".
  Measure words: "(measure word for books)". Particles say what they do: "question particle".
- A word with two clearly different meanings gets two senses (e.g. 会 "can (learned skill)" /
  "will (likely)"). Do not split shades of one meaning.
- `note` (optional, one or two sentences): a usage point a learner needs (e.g. 两 vs 二, 不 vs
  没, 您 is polite). Plain English, no jargon.

## Sentences

- Every meaning: **2 example sentences + 1 conversation** (A/B, 2–4 lines, starting with A).
- Each sentence: `ko` (Chinese), `rom` (pinyin), `en` (English), and for examples `form`: the exact
  characters of the word as they appear in the sentence. The conversation's `form` must appear in
  one of its lines.
- Natural Mainland Putonghua, Simplified characters, the way people speak in everyday life in
  China. Short: examples up to about 12 characters for HSK 1, conversation lines up to about 15.
- Use HSK 1 words wherever possible. A word from outside HSK 1 is fine when there is no way
  around it, but keep it rare.
- Chinese punctuation in Chinese: ，。？！：“” (full width). No spaces in the Chinese.
- People: Chinese names (李明, 王小红, 张老师, 小王, 小李). No Korean names, places or customs.
  Places in China (北京, 上海), money in 块 / 元.
- 你 by default; 您 for older people, teachers, customers.

## Pinyin of sentences

- Same rules as for words. Words written as one unit (`Wǒ xǐhuan hē kāfēi.`), capital letter at the
  start of the sentence and for names (`Lǐ Míng`, `Běijīng`, `Zhōngguó`), English punctuation
  (`, . ? !`) in the pinyin.
- Every character has exactly one syllable (except 儿 joined as r). The validator checks this.
- 了 particle `le`, 的/地/得 `de`, 吗 `ma`, 呢 `ne`, 吧 `ba`, 们 `men`, 子 in 桌子 `zi`, 个 `ge`
  (neutral) unless stressed.

## English

- Natural, plain English. Straight apostrophes and quotes.
- Gender: 他 → he, 她 → she. Otherwise neutral English ("they", "my friend"), and don't add he or
  she where the Chinese has none.
- Translate the meaning, not word for word (你好吗？ → "How are you?").

## HSK 2 (units 26 on)

- Word list `tools/hsk/hsk30-2.tsv`, units `tools/hsk/hsk2-units.json`; drafts set `"tier": "hsk2"`.
- Sentences may use any HSK 1 or HSK 2 word, and can be a little longer: examples up to about
  16 characters, conversation lines up to about 20. Show the word in a typical HSK 2 use
  (reasons with 因为…所以, comparisons with 比, 已经…了, 一边…一边 and so on) where it fits.
- Words listed twice in HSK 2 get two entries when the reading differs (长 cháng "long" /
  zhǎng "grow"; 倒 dǎo "fall over" / dào "pour"; 得 de "verb + 得 + how" / děi "must"; 头 tóu "head" and
  the noun suffix 头 tou) and one entry with two meanings when it does not (省 "province" /
  "save", 实在, 老).

## HSK 3 (units 65 on)

- Word list `tools/hsk/hsk30-3.tsv`, units `tools/hsk/hsk3-units.json`; drafts set `"tier": "hsk3"`.
- Sentences may use any HSK 1–3 word: examples up to about 20 characters, conversation lines up
  to about 25. Natural adult topics (work, study, health, travel, opinions) are fine now.
- The reference pinyin often lists a capitalised surname or place reading (张 Zhāng/zhāng):
  ignore those and draft the everyday word. Two entries only for two real readings with
  different meanings (调 diào "transfer" / tiáo "adjust"; 种 zhǒng / zhòng; 转 zhuǎn / zhuàn when
  both are needed); otherwise one entry, with extra meanings as senses.

## Draft file

JSON as described at the top of `tools/zh-course/add-batch.cjs`. Before handing in a draft, set
`ZH_COURSE_DIR` to a scratch folder, run `add-batch.cjs`, `validate.cjs` (no errors) and
`pinyin-check.cjs` (look at every difference: fix it, or it is a word pinyin-pro reads wrongly).
