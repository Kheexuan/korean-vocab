# Grammar trial — design (2026-11-30)

## Why

The app teaches words, but the meaning of a Korean sentence lives in the endings and particles
(비가 와**서** 집**에** 있**었**어요). The learner wants both kinds of grammar help — understanding
sentences and making their own — and asked for a trial portion: "not too much, not too little".

## Goals

- 10 grammar points, picked by how often each piece appears in the app's 13,735 example sentences.
- Each point: a short note (meaning, how to form it, examples), 5 "understand" questions and 5 "make" questions.
- A new **Grammar** tab listing the points with the learner's best practice score.
- Tapping a grammar piece in any word-by-word breakdown opens its note.
- Notes also show real sentences from the app that use the piece (preferring words the learner has learned).

## Non-goals (for this trial)

- Spaced-repetition review of grammar; points beyond the first 10; free typing of answers.

## Approaches considered

1. **Hand-written notes + exercises in a data file, linked from the existing breakdowns (chosen).**
   Reuses the breakdown tags (e.g. `-어서 | because; and then`) to link pieces and to find real examples.
2. Generate exercises automatically from breakdown sentences: cheap, but the questions would be
   unreliable (wrong distractors, ambiguous answers).
3. A separate grammar mini-app: no link to the words the learner already has.

## Design

- `data/grammar.json`: `points[]` with `id`, `title`, `pattern`, `meaning`, `explain[]`, `forms[]`,
  `examples[]`, `tags[]` (breakdown parts that belong to the point: `f`, optional `g` substring, optional `id`),
  optional `avoid[]` (skip example words containing these), `understand[]` and `make[]` questions.
  - Understand: `{ ko, q, options, answer, why }` — pick the meaning.
  - Make: `{ kind: 'choose', ko (with ___), en, options, answer, why }` or
    `{ kind: 'order', en, tiles (correct order), why }` — tiles shuffled, tap in order.
- `core/grammar.ts`: types, `pointForPart`, `findExamples`, `checkOrder`, `shuffle` — tested in vitest,
  plus a data test (answers in range, tiles join to a sentence, ids unique, every tag matches breakdown parts).
- `Progress.grammar?: Record<pointId, { best, last }>` (optional, so old saves and backups still load).
- Routes: `#grammar` (list), `#grammar=<id>` (note), `#gpractice=<id>` (10 questions, then a score).
- Style: British English, gender-neutral English, polite 해요 speech unless a point needs otherwise.

## Left to the builder

Exact wording, layout details, and which app sentences show as extra examples.
