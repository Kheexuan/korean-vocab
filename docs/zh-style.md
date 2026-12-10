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

## Unit titles and goals

- Titles: short and noun-like (`问候与礼貌用语`). Goals: one sentence of what you can do (`会打招呼、道别、道谢、道歉……`).

## Draft line format (`tools/zh-merge.cjs`)

`key <TAB> glosses <TAB> note`. Entry notes: `w008 <TAB> <TAB> note`. See `tools/zh-export.cjs` for the input.
