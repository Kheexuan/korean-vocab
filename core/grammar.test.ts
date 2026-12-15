import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { afterPractice, afterReview, checkOrder, dueDate, dueLabel, duePoints, findExamples, pointForPart, shuffle, shuffledOptions, tagMatches, type BuildQ, type Grammar } from './grammar';
import type { Vocab } from './types';

const grammar: Grammar = JSON.parse(readFileSync(new URL('../data/grammar.json', import.meta.url), 'utf8'));
const breakdown = JSON.parse(readFileSync(new URL('../data/breakdown.json', import.meta.url), 'utf8'));
const vocab: Vocab = JSON.parse(readFileSync(new URL('../data/vocab.json', import.meta.url), 'utf8'));
const points = grammar.points;

function seeded(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

describe('grammar data', () => {
  it('has 110 points with unique ids and full content', () => {
    expect(points).toHaveLength(110);
    expect(new Set(points.map((p) => p.id)).size).toBe(110);
    for (const p of points) {
      expect(p.explain.length, p.id).toBeGreaterThan(0);
      expect(p.examples.length, p.id).toBeGreaterThanOrEqual(3);
      expect(p.understand, p.id).toHaveLength(5);
      expect(p.make, p.id).toHaveLength(5);
    }
  });

  it('has valid answers', () => {
    for (const p of points) {
      for (const q of [...p.understand, ...p.make]) {
        if ('kind' in q && q.kind === 'build') {
          expect(q.answer.length, q.en).toBeGreaterThan(1);
          for (const alt of q.alt ?? []) expect([...alt].sort(), q.en).toEqual([...q.answer].sort());
          for (const x of q.extra) expect(q.answer, q.en).not.toContain(x);
        } else {
          expect(q.answer, q.ko).toBeGreaterThanOrEqual(0);
          expect(q.answer, q.ko).toBeLessThan(q.options.length);
          expect(new Set(q.options).size, q.ko).toBe(q.options.length);
        }
        if ('kind' in q && q.kind === 'choose') expect(q.ko, q.ko).toContain('___');
      }
    }
  });

  it('every point matches parts in the sentence breakdowns', () => {
    // Rare spellings (-아요, -아서) are kept as tags in case the analyser uses them, so count per point.
    const parts = Object.values(breakdown as Record<string, { p: { f: string; g: string; id?: string }[] }[]>).flatMap((ws) => ws.flatMap((w) => w.p));
    // Group parts by spelling once, so each tag only scans parts with its own f (the full scan per point timed out at 110 points).
    const byForm = new Map<string, typeof parts>();
    for (const x of parts) {
      const list = byForm.get(x.f);
      if (list) list.push(x);
      else byForm.set(x.f, [x]);
    }
    // -긴 하다 is rare in the sentences: until 2026-12-15 most of its matches were the analyser reading -어야 하다 and
    // the short topic ㄴ (건, 처음엔) as -긴 하다. Sentences are never written just to reach the bar, so it has a lower one.
    const RARE: Record<string, number> = { 'gin-hada': 10 };
    for (const p of points) {
      const forms = new Set(p.tags.map((t) => t.f));
      const hits = [...forms].flatMap((f) => byForm.get(f) ?? []).filter((x) => p.tags.some((t) => tagMatches(t, x)));
      expect(hits.length, p.id).toBeGreaterThanOrEqual(RARE[p.id] ?? 50);
    }
  });
});

describe('pointForPart', () => {
  it('links grammar pieces and leaves look-alike words alone', () => {
    expect(pointForPart({ f: '-어서', g: 'because; and then' }, points)?.id).toBe('aseo');
    expect(pointForPart({ f: '이', g: 'subject marker' }, points)?.id).toBe('topic-subject');
    expect(pointForPart({ f: '안', g: 'not', id: 'w080' }, points)?.id).toBe('negation');
    expect(pointForPart({ f: '안', g: 'inside', id: 'w276' }, points)).toBeUndefined();
    expect(pointForPart({ f: '이', g: 'this', id: 'w022' }, points)).toBeUndefined();
    expect(pointForPart({ f: '면', g: 'cotton' }, points)).toBeUndefined();
    expect(pointForPart({ f: '이', g: '(with 되다/아니다) marks what something becomes' }, points)?.id).toBe('doeda-anida');
  });

  it('tells the three uses of 보다 apart, and 말다 (do not) from 말고 (instead of)', () => {
    expect(pointForPart({ f: '보다', g: 'than' }, points)?.id).toBe('boda');
    expect(pointForPart({ f: '보다', g: '(-아/어 보다) try doing', id: 'w041' }, points)?.id).toBe('a-boda');
    expect(pointForPart({ f: '보다', g: 'to see, watch; to meet', id: 'w041' }, points)).toBeUndefined();
    expect(pointForPart({ f: '말다', g: "(-지 말다) don't" }, points)?.id).toBe('ji-mara');
    expect(pointForPart({ f: '말다', g: '(N 말고) not N, instead of N' }, points)).toBeUndefined();
    expect(pointForPart({ f: '때', g: 'time, when', id: 'w1222' }, points)?.id).toBe('l-ttae');
    expect(pointForPart({ f: '전', g: 'jeon (Korean pancake)', id: 'w1318' }, points)).toBeUndefined();
    expect(pointForPart({ f: '같다', g: '(-ㄴ 것 같다) it seems, I think', id: 'w048' }, points)?.id).toBe('geot-gatda');
    expect(pointForPart({ f: '같다', g: 'to be the same; to seem', id: 'w048' }, points)).toBeUndefined();
    expect(pointForPart({ f: '주다', g: 'to give', id: 'w015' }, points)).toBeUndefined();
    expect(pointForPart({ f: '와', g: 'wow' }, points)).toBeUndefined();
    expect(pointForPart({ f: '만', g: 'ten thousand', id: 'w391' }, points)).toBeUndefined();
    expect(pointForPart({ f: '도', g: 'degree(s)' }, points)).toBeUndefined();
    expect(pointForPart({ f: '만', g: 'only, just' }, points)?.id).toBe('man');
    expect(pointForPart({ f: '-래요', g: 'they say it is …' }, points)?.id).toBe('daeyo');
    expect(pointForPart({ f: '-ㄹ래요', g: "do you want to …? / I'll … (polite)" }, points)?.id).toBe('lraeyo');
  });

  it('links the set 6 patterns and not their look-alikes', () => {
    expect(pointForPart({ f: '-어', g: 'casual ending (반말)' }, points)?.id).toBe('banmal');
    expect(pointForPart({ f: '-어', g: 'joins two verbs (-아/어)' }, points)).toBeUndefined();
    expect(pointForPart({ f: '-예요', g: 'is (polite)' }, points)?.id).toBe('ieyo');
    expect(pointForPart({ f: '-시', g: 'honorific (shows respect)' }, points)?.id).toBe('honorific');
    expect(pointForPart({ f: '-자', g: "let's … (casual)" }, points)?.id).toBe('ja');
    expect(pointForPart({ f: '-자', g: 'as soon as, when' }, points)).toBeUndefined();
    expect(pointForPart({ f: '때문', g: '(때문에) because of', id: 'w1778' }, points)?.id).toBe('ttaemune');
    expect(pointForPart({ f: '않다', g: '(-지 않다) not' }, points)?.id).toBe('negation');
  });

  it('links the set 7 patterns and not their look-alikes', () => {
    expect(pointForPart({ f: '적', g: '(-ㄴ 적 있다) have ever done', id: 'w1227' }, points)?.id).toBe('jeok-itda');
    expect(pointForPart({ f: '적', g: 'enemy', id: 'w1227' }, points)).toBeUndefined();
    expect(pointForPart({ f: '적', g: '-ic, -ing (감동적 = moving)' }, points)?.id).toBe('jeok');
    expect(pointForPart({ f: '줄', g: '(-ㄹ 줄 알다) know how to', id: 'w867' }, points)?.id).toBe('l-jul');
    expect(pointForPart({ f: '줄', g: 'line, queue', id: 'w867' }, points)).toBeUndefined();
    expect(pointForPart({ f: '나다', g: '(-고 나서) after doing', id: 'w2737' }, points)?.id).toBe('go-naseo');
    expect(pointForPart({ f: '나다', g: 'to come out, occur (생각이 나다 = to remember)', id: 'w2737' }, points)).toBeUndefined();
    expect(pointForPart({ f: '-ㄹ까', g: '(afraid) that … might (-ㄹ까 봐)' }, points)?.id).toBe('kka-bwa');
    expect(pointForPart({ f: '-ㄹ까', g: 'shall we …? (casual)' }, points)?.id).toBe('lkkayo');
    expect(pointForPart({ f: '하다', g: '(-긴 하다) it is … (but)', id: 'w037' }, points)?.id).toBe('gin-hada');
    expect(pointForPart({ f: '하다', g: 'to do', id: 'w037' }, points)).toBeUndefined();
  });

  it('links the set 8 patterns and not their look-alikes', () => {
    expect(pointForPart({ f: '되다', g: '(-게 되다) end up, come to', id: 'w040' }, points)?.id).toBe('ge-doeda');
    expect(pointForPart({ f: '되다', g: 'to become', id: 'w040' }, points)).toBeUndefined();
    expect(pointForPart({ f: '두다', g: '(-아 두다) keep (in a state), leave', id: 'w2739' }, points)?.id).toBe('a-duda');
    expect(pointForPart({ f: '놓다', g: '(-아 놓다) do in advance', id: 'w552' }, points)?.id).toBe('a-duda');
    expect(pointForPart({ f: '놓다', g: 'to put, place', id: 'w552' }, points)).toBeUndefined();
    expect(pointForPart({ f: '-든지', g: 'or, either … or (whichever)' }, points)?.id).toBe('geona-deunji');
    expect(pointForPart({ f: '-다면서요', g: 'I heard … — is that right?' }, points)?.id).toBe('damyeonseo');
    expect(pointForPart({ f: '-을수록', g: 'the more …' }, points)?.id).toBe('surok');
    expect(pointForPart({ f: '-자마자', g: 'as soon as' }, points)?.id).toBe('jamaja');
    expect(pointForPart({ f: '만큼', g: 'as much as' }, points)?.id).toBe('mankeum');
  });

  it('links the set 9 patterns and not their look-alikes', () => {
    expect(pointForPart({ f: '로', g: 'decide to (-기로 하다)' }, points)?.id).toBe('giro-hada');
    expect(pointForPart({ f: '로', g: 'by, with (means); toward; (-기로 하다) decide to' }, points)?.id).toBe('euro');
    expect(pointForPart({ f: '편', g: 'side, tendency (-ㄴ 편이다 = fairly)' }, points)?.id).toBe('pyeon');
    expect(pointForPart({ f: '편', g: 'side (whose side someone is on)' }, points)).toBeUndefined();
    expect(pointForPart({ f: '바람', g: '(-는 바람에) because, as a result of', id: 'w223' }, points)?.id).toBe('baram-e');
    expect(pointForPart({ f: '바람', g: 'wind', id: 'w223' }, points)).toBeUndefined();
    expect(pointForPart({ f: '따르다', g: '(-에 따라) according to, depending on' }, points)?.id).toBe('e-ttara');
    expect(pointForPart({ f: '따르다', g: 'to pour', id: 'w1654' }, points)).toBeUndefined();
    expect(pointForPart({ f: '척', g: 'pretending (-는 척)' }, points)?.id).toBe('cheok');
    expect(pointForPart({ f: '-던데요', g: '… (I noticed), you know' }, points)?.id).toBe('deonde');
  });

  it('links the set 10 patterns and not their look-alikes', () => {
    expect(pointForPart({ f: '-겠', g: "(-아/어야겠다) I'd better, I'll have to" }, points)?.id).toBe('aya-getda');
    expect(pointForPart({ f: '-겠', g: "(알겠어요) I've got it / will" }, points)?.id).toBe('get');
    expect(pointForPart({ f: '터', g: "(-ㄹ 테니까) since I'll …" }, points)?.id).toBe('l-tenikka');
    expect(pointForPart({ f: '-나', g: '(-나 보다) it seems, must be' }, points)?.id).toBe('na-boda');
    expect(pointForPart({ f: '-ㄴ가', g: '(-ㄴ가 보다) it seems' }, points)?.id).toBe('na-boda');
    expect(pointForPart({ f: '-ㄴ가', g: '…? (soft question)' }, points)).toBeUndefined();
    expect(pointForPart({ f: '-다는', g: 'that says …, meaning …' }, points)?.id).toBe('daneun');
    expect(pointForPart({ f: '-다니', g: '(surprise) that …' }, points)?.id).toBe('dani');
    expect(pointForPart({ f: '-다니까요', g: 'I told you … (insisting)' }, points)).toBeUndefined();
    expect(pointForPart({ f: '뿐', g: 'only, just (-ㄹ 뿐이다)' }, points)?.id).toBe('ppunida');
    expect(pointForPart({ f: '대로', g: 'as, in the way that' }, points)?.id).toBe('neun-daero');
    expect(pointForPart({ f: '비하다', g: '(-에 비해) compared with, for (its size)' }, points)?.id).toBe('e-bihae');
    expect(pointForPart({ f: '김', g: '(-는 김에) while you are at it', id: 'w3642' }, points)?.id).toBe('neun-gime');
    expect(pointForPart({ f: '김', g: 'laver (dried seaweed)', id: 'w3642' }, points)).toBeUndefined();
    expect(pointForPart({ f: '채', g: 'as it is (-ㄴ 채로 = while still)' }, points)?.id).toBe('n-chaero');
  });

  it('links the set 11 patterns and not their look-alikes', () => {
    expect(pointForPart({ f: '지다', g: '(-아/어지다) to become', id: 'w1125' }, points)?.id).toBe('a-jida');
    expect(pointForPart({ f: '지다', g: '(해가 지다) to set (the sun)', id: 'w1125' }, points)).toBeUndefined();
    expect(pointForPart({ f: '있다', g: '(-어 있다) be in a state (앉아 있다 = be sitting)', id: 'w038' }, points)?.id).toBe('a-itda');
    expect(pointForPart({ f: '있다', g: '(-고 있다) be …ing', id: 'w038' }, points)?.id).toBe('go-itda');
    expect(pointForPart({ f: '가', g: "(with 되다/아니다) marks what something becomes or isn't" }, points)?.id).toBe('doeda-anida');
    expect(pointForPart({ f: '가', g: 'subject marker' }, points)?.id).toBe('topic-subject');
    expect(pointForPart({ f: '중', g: 'in the middle of (회의 중 = in a meeting)', id: 'w1223' }, points)?.id).toBe('jung');
    expect(pointForPart({ f: '이나', g: 'as many as, a whole … (more than expected)' }, points)?.id).toBe('ina');
    expect(pointForPart({ f: '나', g: 'or' }, points)?.id).toBe('ina');
    expect(pointForPart({ f: '나', g: 'I, me (casual)', id: 'w017' }, points)).toBeUndefined();
    expect(pointForPart({ f: '-으며', g: 'while, and (written style)' }, points)?.id).toBe('myeo');
    expect(pointForPart({ f: '-니', g: 'when, since, as (보니 = when I looked)' }, points)?.id).toBe('euni');
    expect(pointForPart({ f: '-니', g: '…? (casual question)' }, points)).toBeUndefined();
    expect(pointForPart({ f: '-니까', g: 'because, since' }, points)?.id).toBe('nikka');
    expect(pointForPart({ f: '-다', g: 'plain ending (casual statement or exclamation)' }, points)?.id).toBe('handa');
    expect(pointForPart({ f: '-다', g: 'dictionary form (the word as quoted)' }, points)).toBeUndefined();
    expect(pointForPart({ f: '지', g: '(-ㄴ 지) since (doing)' }, points)?.id).toBe('n-ji');
    expect(pointForPart({ f: '-는지', g: "whether, if (I don't know if …)" }, points)?.id).toBe('neunji');
    expect(pointForPart({ f: '-어서요', g: 'because … (polite)' }, points)?.id).toBe('aseoyo');
    expect(pointForPart({ f: '-어서', g: 'because; and then' }, points)?.id).toBe('aseo');
  });
});

describe('findExamples', () => {
  const sentences = new Map<string, { ko: string; en: string }>();
  for (const e of vocab.entries)
    for (const s of e.senses) s.examples.forEach((ex, i) => sentences.set(`${e.id}:${s.id}:${i}`, ex));

  it('finds short real sentences, without the patterns to avoid', () => {
    const go = points.find((p) => p.id === 'go')!;
    const found = findExamples(go, breakdown, sentences, 4);
    expect(found).toHaveLength(4);
    for (const f of found) {
      expect(f.ko).toContain(f.word);
      expect(f.ko).not.toMatch(/고 (싶|있)/);
    }
  });

  it('puts preferred sentences first', () => {
    const aseo = points.find((p) => p.id === 'aseo')!;
    const all = findExamples(aseo, breakdown, sentences, 50);
    const wanted = all[all.length - 1].key;
    expect(findExamples(aseo, breakdown, sentences, 4, (k) => (k === wanted ? 1 : 0))[0].key).toBe(wanted);
  });

  it('only uses sentences with a required piece (future -ㄹ only with 거예요)', () => {
    const future = points.find((p) => p.id === 'l-geoyeyo')!;
    const found = findExamples(future, breakdown, sentences, 20);
    expect(found.length).toBeGreaterThan(3);
    for (const f of found) expect(f.ko).toMatch(/거예|거야/);
  });

  it('leaves out excluded forms (no past tense under the present ending)', () => {
    const now = points.find((p) => p.id === 'ayo-eoyo')!;
    for (const f of findExamples(now, breakdown, sentences, 20)) expect(f.word, f.ko).not.toMatch(/[었았였했]/);
  });
});

describe('practice helpers', () => {
  const q: BuildQ = { kind: 'build', en: '', answer: ['a', 'b', 'c'], alt: [['b', 'a', 'c']], extra: ['x'], why: '' };

  it('accepts the answer and listed alternatives only', () => {
    expect(checkOrder(['a', 'b', 'c'], q)).toBe(true);
    expect(checkOrder(['b', 'a', 'c'], q)).toBe(true);
    expect(checkOrder(['c', 'b', 'a'], q)).toBe(false);
    expect(checkOrder(['a', 'b'], q)).toBe(false);
    expect(checkOrder(['a', 'x', 'c'], q)).toBe(false);
  });

  it('shuffles without losing items and tracks the answer', () => {
    const rand = seeded(7);
    expect(shuffle([1, 2, 3, 4, 5], rand).sort()).toEqual([1, 2, 3, 4, 5]);
    for (let i = 0; i < 20; i++) {
      const r = shuffledOptions(['right', 'b', 'c', 'd'], 0, rand);
      expect(r.options[r.answer]).toBe('right');
    }
  });
});

describe('grammar review schedule', () => {
  const now = new Date(2026, 11, 2, 12);
  const days = (iso: string) => Math.round((+new Date(iso) - +now) / 86_400_000);

  it('brings a well-practised point back in 3 days and a shaky one tomorrow', () => {
    expect(days(afterPractice(undefined, 9, 10, now).due!)).toBe(3);
    expect(days(afterPractice(undefined, 5, 10, now).due!)).toBe(1);
    expect(afterPractice({ best: 9, last: '', step: 2 }, 4, 10, now).best).toBe(9);
  });

  it('spaces reviews out when right, keeps them when half right, restarts when all wrong', () => {
    let r = afterPractice(undefined, 10, 10, now); // step 1
    r = afterReview(r, 2, 2, now);
    expect(days(r.due!)).toBe(7);
    r = afterReview(r, 2, 2, now);
    expect(days(r.due!)).toBe(16);
    expect(days(afterReview(r, 1, 2, now).due!)).toBe(16);
    expect(days(afterReview(r, 0, 2, now).due!)).toBe(1);
    for (let i = 0; i < 20; i++) r = afterReview(r, 2, 2, now);
    expect(days(r.due!)).toBe(180);
  });

  it('schedules points practised before reviews existed from their last practice', () => {
    const old = { best: 9, last: new Date(2026, 10, 25, 12).toISOString() };
    expect(dueDate(old)).toEqual(new Date(2026, 10, 28, 12));
    expect(duePoints({ a: old, b: { best: 3, last: now.toISOString() } }, ['a', 'b', 'gone'], now)).toEqual(['a']);
    expect(dueLabel({ best: 3, last: now.toISOString() }, now)).toBe('tomorrow');
  });

  it('lists due points most overdue first and skips points no longer in the app', () => {
    const recs = {
      x: { best: 8, last: '', due: new Date(2026, 11, 1).toISOString() },
      y: { best: 8, last: '', due: new Date(2026, 10, 20).toISOString() },
      z: { best: 8, last: '', due: new Date(2026, 11, 9).toISOString() },
    };
    expect(duePoints(recs, ['x', 'y', 'z'], now)).toEqual(['y', 'x']);
    expect(duePoints(recs, ['x'], now)).toEqual(['x']);
  });
});
