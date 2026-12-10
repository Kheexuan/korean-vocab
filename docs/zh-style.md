# Chinese (Simplified) translation style

Used for `data/zh/*.json`. The readers are Chinese speakers learning Korean who may not read English.

## Word meanings (glosses)

- Short dictionary-style meanings, like the English: usually 1–4 per meaning, separated by `；`.
- Translate the **Korean word's meaning**, using the English only as a guide. When the English is
  awkward in Chinese, write what a Chinese dictionary would say.
- Verbs and adjectives: no "to" and no 是. `to be okay; to be fine` → `没关系；还好；不要紧`. Descriptive verbs → adjectives: `to be pretty` → `漂亮`.
- Keep the English brackets as Chinese brackets: `excuse me (to get attention)` → `劳驾（引起注意时）`.
- Within one word, two meanings must not have the same Chinese. Add a bracket to tell them apart.
- Use mainland vocabulary and Simplified characters (手机, 地铁, 出租车, 视频, 软件).

## Notes

- Translate faithfully, in plain, natural Chinese, 1–2 sentences like the English.
- Korean stays in Hangul. Put Korean between spaces, not inside quotes: `미안해 用于朋友之间。`
- **Notes that compare with English** ("where English says 'my'") must be rewritten for a Chinese reader. Compare with Chinese where that helps, or just say what the Korean does. Never mention English grammar to a Chinese reader.
- Quoted meanings use Chinese quotation marks: `네 意为“你的”（너의 的缩略）`.
- People are gender-neutral: use 对方, 那个人, or the name. Never guess 他/她.
- If a note shows hanja for a Korean word, write it in Simplified characters: 수입（输入）. Or leave it out.
- Name Korean foods by what they are, not by a look-alike (송편 = 松片；韩式半月形年糕, not 松饼, which means a muffin or pancake).
- Use 。 at the end of note sentences, and ，、：（） inside them.

## Sentences (examples and conversation lines)

- Translate the **Korean sentence** into natural spoken Chinese; use the English to check the meaning, not as the source.
- Match the tone: polite Korean (해요/합니다) → normal polite Chinese; casual 반말 → casual Chinese (吧、啊、呢 where natural).
- Korean personal names stay in Hangul: `你好，我是민수。` Places with a standard Chinese name use it (首尔、釜山、济州岛、汉江、明洞).
- Brackets in the English that explain the situation (`(shop staff to a customer)`) become Chinese brackets: `（店员对顾客说）`.
- Gender-neutral: when the Korean doesn't say, don't add 他/她; use the name, 对方, 那个人, or leave the subject out as Chinese naturally does.
- Won amounts: `5,000원` → `5000韩元`. Keep numbers as digits.
- Line format for `tools/zh-sent.cjs merge`: `key<TAB>Chinese`.

## Unit titles and goals

- Titles: short and noun-like (`问候与礼貌用语`). Goals: one sentence of what you can do (`会打招呼、道别、道谢、道歉……`).

## Draft line format (`tools/zh-merge.cjs`)

`key <TAB> glosses <TAB> note`. Entry notes: `w008 <TAB> <TAB> note`. See `tools/zh-export.cjs` for the input.
- Famous people use their usual Chinese name (손흥민 → 孙兴慜); other Korean names stay in Hangul.
- 동생 with no gender given: 弟弟／妹妹 is fine; better, use the name or leave it out when Chinese allows.
- Large won amounts may use 万: 150万韩元.
- 他们 is fine for a group of people (it is the normal plural); avoid 他/她 for one person whose gender is unknown.
