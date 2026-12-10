import './style.css';
import { pickWord } from '../../core/pick';
import { buildQuestion, buildSentenceQuestion, checkTyped, glossText, setGlossSeparator, pickMode, setCourseScript, typedHint, unitTopics, type Question, type Topics, type TypedResult } from '../../core/quiz';
import { isChecked, isMastered, isMature, knownWordIds, planSession, Rating, review, setLearned, streak, type Progress } from '../../core/srs';
import { analyse, analyseZh, buildIndex, type ReaderIndex, type Token } from '../../core/reader';
import { COURSES, courseFromStorage, type CourseId } from '../../core/course';
import { pinyinPlain } from '../../core/pinyin';
import { allCards, dialogueExample, type CardRef, type Dialogue, type Entry, type Example, type Levels, type Vocab } from '../../core/types';
import { afterPractice, afterReview, checkOrder, dueLabel, duePoints, findExamples, pointForPart, shuffle, shuffledOptions, type BuildQ, type Grammar, type GrammarPoint } from '../../core/grammar';
import { icon } from './icons';
import { courseVoices, setVoiceLang, onVoicesChanged, quality, speakConversation, speakText, speakLines, stopSpeaking, voicesSupported } from './voice';
import { buildListenTest, checkDictation, checkPhrase, SPELL_PLAN, TEST_PLAN, WRITE_PLAN, type ListenItem, type PhraseResult } from '../../core/listentest';
import { exportReview, nextToReview, reviewSentences, type Reviews } from '../../core/review';
import { isSaved, removeText, saveText } from '../../core/texts';
import { dailyGoal, dayCount, DAILY_GOALS, lastWeek, logPractice } from '../../core/daily';
import { importCheck, koreanWithAppWide, loadProgress, readProgressStrict, normalise, requestPersistence, saveProgress, withAppWide } from './store';
import { dateText, lang, setCourseNames, setLang, t, tk, tn } from './i18n';
import { applyGrammarOverlay, applyLevelsOverlay, applyVocabOverlay, vocabCoverage, type Lang } from '../../core/lang';

const app = document.getElementById('app')!;

// ---------- course (the language being learned) ----------

const COURSE_KEY = 'course';
const storedCourse = (): string | null => {
  try {
    return localStorage.getItem(COURSE_KEY);
  } catch {
    return null;
  }
};
{
  const asked = location.hash.match(/^#course=(\w+)$/)?.[1];
  if (asked === 'ko' || asked === 'zh') {
    try {
      localStorage.setItem(COURSE_KEY, asked);
    } catch {
      /* storage blocked */
    }
    history.replaceState(null, '', '#home');
  }
}
/** False when the browser blocks storage (then the course choice could not be kept). */
const canStore = (): boolean => {
  try {
    localStorage.setItem('storage-test', '1');
    localStorage.removeItem('storage-test');
    return true;
  } catch {
    return false;
  }
};
const course = COURSES[courseFromStorage(storedCourse())];
/** The `lang` attribute for text in the language being learned. */
const la = `lang="${course.speechLang}"`;
setCourseScript(course.id);
if (course.id === 'zh') setCourseNames('Chinese', '中文');
setVoiceLang(course.voicePrefix, course.speechLang);
/** The language being learned, named in the app's text language. */
const courseName = () => (lang() === 'zh' ? { ko: '韩语', zh: '中文' }[course.id] : course.name);
/** Pinyin (or romanization) under a sentence, in the Chinese course unless turned off. */
const pyLine = (rom?: string) => (rom && course.id === 'zh' && progress.settings.pinyin !== false ? `<p class="py">${esc(rom)}</p>` : '');
/** `t` under another name, for code where `t` is a local variable. */
const translate = t;

let vocab: Vocab;
let levels: Levels;
let cards: CardRef[];
let topics: Topics;
let progress: Progress;
let persisted: boolean | undefined;

// ---------- helpers ----------

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function highlight(ex: Example): string {
  const i = ex.ko.indexOf(ex.form);
  if (i < 0) return esc(ex.ko);
  return esc(ex.ko.slice(0, i)) + `<mark>${esc(ex.form)}</mark>` + esc(ex.ko.slice(i + ex.form.length));
}

const POS_KEY: Record<string, string> = {
  noun: tk('noun'), pronoun: tk('pronoun'), numeral: tk('number'), verb: tk('verb'), adjective: tk('adjective'),
  adverb: tk('adverb'), determiner: tk('determiner'), interjection: tk('interjection'), expression: tk('phrase'),
  'measure word': tk('measure word'), particle: tk('particle'), preposition: tk('preposition'), conjunction: tk('conjunction'),
};
const posLabel = (pos: string) => (POS_KEY[pos] ? t(POS_KEY[pos]) : pos);

const LEVEL_KEY: Record<string, string> = { haeyo: tk('polite'), hapsyo: tk('formal'), banmal: tk('casual') };
const levelLabel = (l: string) => (l === 'neutral' ? '' : LEVEL_KEY[l] ? t(LEVEL_KEY[l]) : l);
const levelChip = (l: string) => (levelLabel(l) ? `<span class="lvl">${levelLabel(l)}</span>` : '');

/** A sentence's translation, or nothing when the chosen language doesn't have it yet. */
const transl = (en: string, extra = '') => (en || extra ? `<p class="en">${esc(en)}${extra ? ` ${extra}` : ''}</p>` : '');

function speakButton(text: string, big = false): string {
  return 'speechSynthesis' in window
    ? `<button class="speak ${big ? 'big' : ''}" data-say="${esc(text)}" aria-label="${t('Play pronunciation')}">${icon.speaker()}</button>`
    : '';
}

function speak(text: string) {
  speakText(text, progress.settings);
}

function homographTag(e: Entry): string {
  return e.homograph ? `<sup class="hom" title="${esc(t('One of several words spelled {w}', { w: e.lemma }))}">${e.homograph}</sup>` : '';
}

function metaChips(e: Entry): string {
  return `<div class="chips">
    <span class="chip pos">${posLabel(e.pos)}</span>
    <span class="chip">${esc(e.rom)}</span>
    ${e.pron ? `<span class="chip" title="${t('Pronounced')}">[${esc(e.pron)}]</span>` : ''}
    ${e.hanja ? `<span class="chip${lang() === 'zh' ? ' hanja' : ''}" lang="zh" title="${t('Chinese characters')}">${esc(e.hanja)}</span>` : ''}
  </div>`;
}

function wordHeader(e: Entry, big = true): string {
  return `
    <div class="lemma-row">
      <h2 class="${big ? 'lemma' : 'lemma small'} grow" ${la}>${esc(e.lemma)}${homographTag(e)}</h2>
      ${speakButton(e.lemma, true)}
    </div>`;
}

// Word-by-word breakdown of each example (built by tools/breakdown.py from data/lexicon.json).
interface Part { f: string; g: string; id?: string; r?: string }
interface WordParts { w: string; p: Part[] }
let breakdown: Record<string, WordParts[]> = {};
const exampleKeys = new Map<object, string>();
/** Breakdown key → the sentence it belongs to (examples and conversation lines). */
const sentenceByKey = new Map<string, { ko: string; en: string }>();
let grammar: Grammar = { version: 1, points: [] };

/** A part's gloss; grammar pieces (e.g. -어서) link to their grammar note. */
/** Breakdown glosses in the chosen language (English gloss → translation); null in English. */
let glossLang: Record<string, string> | null = null;
/** A part's gloss as shown: the English, or its translation (nothing when there isn't one yet). */
const shownGloss = (g: string) => (glossLang ? (glossLang[g] ?? '') : g);

/** A part's gloss; grammar pieces (e.g. -어서) link to their grammar note. Matching uses the English gloss. */
function grammarGloss(p: { f: string; g: string; id?: string }, cls = 'bd-g'): string {
  const text = p.g ? shownGloss(p.g) : '';
  if (!text) return '';
  const gp = pointForPart(p, grammar.points);
  return gp
    ? `<a class="${cls} g-link" href="#grammar=${gp.id}" title="${esc(t('Grammar: {x}', { x: gp.title }))}">${esc(text)}</a>`
    : `<span class="${cls}">${esc(text)}</span>`;
}

function breakdownHtml(ex: object): string {
  const words = breakdown[exampleKeys.get(ex) ?? ''];
  if (!words?.length) return '';
  const part = (p: Part) => {
    const ko = `<span class="bd-ko" ${la}>${esc(p.f)}</span>`;
    const py = p.r ? ` <span class="bd-r">${esc(p.r)}</span>` : '';
    return `<span class="bd-part">${p.id ? `<a href="#word=${p.id}">${ko}</a>` : ko}${py} ${grammarGloss(p)}</span>`;
  };
  return `
    <details class="bd">
      <summary>${t('Word by word')} ${icon.chevron()}</summary>
      <ul>${words
        // Chinese words are one piece each, so the word is not repeated before its part.
        .map((w) => `<li>${course.id === 'zh' && w.p.length === 1 ? '' : `<span class="bd-w" ${la}>${esc(w.w)}</span>`}<span class="bd-parts">${w.p.map(part).join('<span class="bd-plus">+</span>')}</span></li>`)
        .join('')}</ul>
    </details>`;
}

function exampleHtml(ex: Example): string {
  return `
    <li class="example">
      <div class="ko-line"><p class="ko" ${la}>${highlight(ex)}</p>${speakButton(ex.ko)}</div>
      ${pyLine(ex.rom)}
      ${transl(ex.en, levelChip(ex.level))}
      ${breakdownHtml(ex)}
    </li>`;
}

/** Conversations on screen, so a play button can find its lines. Cleared on every page change. */
const talkRegistry = new Map<string, Dialogue>();

function talkButton(d: Dialogue): string {
  if (!('speechSynthesis' in window)) return '';
  const id = `t${talkRegistry.size}`;
  talkRegistry.set(id, d);
  return `<button class="talk-play" data-talk="${id}" aria-label="${t('Play the whole conversation')}">${icon.speaker()} ${t('Play conversation')}</button>`;
}

/** Plays a conversation and highlights each line as it is spoken. */
function playTalk(d: Dialogue, box: Element | null, rate?: number) {
  const lines = box ? [...box.querySelectorAll('.line')] : [];
  speakConversation(d.lines, rate ? { ...progress.settings, rate } : progress.settings, (i) =>
    lines.forEach((el, li) => el.classList.toggle('speaking', li === i)),
  );
}

function dialogueHtml(d: Dialogue): string {
  return `
    <li class="dialogue">${talkButton(d)}${d.lines
      .map(
        (l) => `<div class="line">
          <span class="who who-${l.s}">${l.s}</span>
          <div>
            <div class="ko-line"><p class="ko" ${la}>${l.ko.includes(d.form) ? highlight({ ko: l.ko, en: l.en, form: d.form, level: d.level }) : esc(l.ko)}</p>${speakButton(l.ko)}</div>
            ${pyLine(l.rom)}
            ${transl(l.en)}
            ${breakdownHtml(l)}
          </div>
        </div>`,
      )
      .join('')}
      ${levelChip(d.level)}
    </li>`;
}

function checkButton(e: Entry): string {
  const on = isChecked(e, progress);
  return `<button class="check ${on ? 'on' : ''}" data-check="${e.id}" aria-pressed="${on}">${on ? icon.check() + ' ' + t('Learned') : icon.circle() + ' ' + t('Mark as learned')}</button>`;
}

/** One card per meaning: gloss, examples, and its conversations. */
function senseCard(e: Entry, si: number): string {
  const s = e.senses[si];
  const many = e.senses.length > 1;
  return `
    <section class="card">
      <div class="sense-head">
        ${many ? `<span class="sense-num">${si + 1}</span>` : ''}
        <div>
          <p class="gloss">${esc(glossText(s.gloss))}</p>
          ${s.note ? `<p class="sense-note">${esc(s.note)}</p>` : ''}
        </div>
      </div>
      <p class="block-label">${t('Examples')}</p>
      <ul class="examples">${s.examples.map(exampleHtml).join('')}</ul>
      ${
        s.dialogues?.length
          ? `<p class="block-label conv">${icon.bubbles()} ${t('In conversation')}</p><ul class="dialogues">${s.dialogues.map(dialogueHtml).join('')}</ul>`
          : ''
      }
    </section>`;
}

function relatedHtml(e: Entry): string {
  const rel = (e.related ?? []).map((id) => vocab.entries.find((x) => x.id === id)).filter(Boolean) as Entry[];
  if (!rel.length) return '';
  return `<div><h3>${t('See also')}</h3><div class="chips">${rel
    .map((r) => `<a class="chip" href="#word=${r.id}"><span ${la}>${esc(r.lemma)}${r.homograph ? `<sup>${r.homograph}</sup>` : ''}</span> <small>${esc(r.senses[0].gloss[0])}</small></a>`)
    .join('')}</div></div>`;
}

function bar(value: number, max: number, label: string): string {
  const pct = max ? Math.min(100, (value / max) * 100) : 0;
  return `<div class="bar" role="progressbar" aria-valuenow="${value}" aria-valuemax="${max}" aria-label="${esc(label)}"><span style="width:${pct.toFixed(1)}%"></span></div>`;
}

async function commit(next: Progress) {
  progress = next;
  await saveProgress(progress, course.storeKey);
  if (course.id !== 'ko') {
    // Only when the Korean record was read: a failed read must never overwrite Korean progress.
    const ko = koreanWithAppWide(await readProgressStrict(), progress);
    if (ko) await saveProgress(ko);
  }
}

// ---------- screens ----------

const WEEKDAY_ZH = '日一二三四五六';

/** When a grammar point is next due, in words. */
function dueText(r: Parameters<typeof dueLabel>[0]): string {
  const s = dueLabel(r, new Date());
  if (s === 'today') return t('today');
  if (s === 'tomorrow') return t('tomorrow');
  return t('in {n} days', { n: Number(s.replace(/\D/g, '')) });
}

function renderHome() {
  const now = new Date();
  const word = pickWord(vocab.entries, now);
  const session = planSession(cards, progress, now);
  const total = session.due.length + session.fresh.length;
  // The unit to continue: the first one with words not yet learned.
  const unit = levels.units.find((u) => vocab.entries.some((e) => e.unit === u.id && !isChecked(e, progress)));
  // The level you're on is the one that unit belongs to. Level targets are cumulative
  // (Intermediate's 5,690 includes Beginner), so progress counts every level up to it.
  const withWords = levels.tiers.filter((t) => vocab.entries.some((e) => e.tier === t.id));
  const tier = levels.tiers.find((t) => t.id === unit?.tier) ?? withWords[withWords.length - 1] ?? levels.tiers[0];
  const upTo = new Set(levels.tiers.slice(0, levels.tiers.indexOf(tier) + 1).map((t) => t.id));
  const tierEntries = vocab.entries.filter((e) => upTo.has(e.tier));
  const learned = tierEntries.filter((e) => isChecked(e, progress)).length;
  const checkedTotal = Object.keys(progress.learned).length;
  const days = streak(progress, now);
  const next = tier.milestones.find((m) => m.words > learned) ?? tier.milestones[tier.milestones.length - 1];
  const levelRows = withWords.length > 1
    ? `<ul class="level-rows">${withWords
        .map((t) => {
          const es = vocab.entries.filter((e) => e.tier === t.id);
          const n = es.filter((e) => isChecked(e, progress)).length;
          return `<li class="${t === tier ? 'on' : ''}"><span>${esc(t.name)}</span><span>${n.toLocaleString()} / ${es.length.toLocaleString()}</span></li>`;
        })
        .join('')}</ul>`
    : '';
  const unitWords = unit ? vocab.entries.filter((e) => e.unit === unit.id) : [];
  const unitLeft = unitWords.filter((e) => !isChecked(e, progress)).length;
  const firstEx = word.senses[0].examples[0];

  const goal = dailyGoal(progress);
  const today = dayCount(progress, now);
  const goalPct = Math.min(100, Math.round((today / goal) * 100));
  const gDue = grammar.points.length ? grammarDue() : [];
  // One clear next step: reviews first, then grammar that's due, then new words.
  const nextStep = !checkedTotal
    ? { href: unit ? `#words=${unit.id}` : '#words', label: t('Choose words to learn') }
    : total
      ? { href: '#quiz', label: tn(total, 'Start quiz · {n} question', 'Start quiz · {n} questions') }
      : gDue.length
        ? { href: '#greview', label: t('Grammar review · {n} due', { n: gDue.length }) }
        : unit
          ? { href: `#words=${unit.id}`, label: t('Learn new words · Unit {n}', { n: unit.id }) }
          : { href: '#quiz=extra', label: t('Extra practice') };
  const week = lastWeek(progress, now)
    .map((d) => `<li class="${d.met ? 'met' : d.count ? 'some' : ''}${d.today ? ' today' : ''}" title="${d.key}: ${d.count}"><span></span>${lang() === 'zh' ? WEEKDAY_ZH[new Date(`${d.key}T12:00:00`).getDay()] : d.label}</li>`)
    .join('');
  const practiceRow = (href: string, ic: string, title: string, sub: string) =>
    `<a class="row-item" href="${href}"><span class="row-icon">${ic}</span><span class="row-text"><b>${title}</b><span>${sub}</span></span>${icon.chevron()}</a>`;
  const lt = progress.listenTest;
  const wt = progress.writeTest;

  app.innerHTML = `
    <header class="page-head">
      <div>
        <p class="sub">${esc(dateText(now, { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
        <h1 ${la}>${course.heading}</h1>
      </div>
    </header>

    <section class="card today">
      <div class="today-top">
        <div class="goal-ring${today >= goal ? ' met' : ''}" style="--p:${goalPct}" role="img" aria-label="${esc(t('{a} of {b} answers today', { a: today, b: goal }))}">
          <div>${today >= goal ? icon.check() : `<b>${today}</b><small>/${goal}</small>`}</div>
        </div>
        <div class="today-text">
          <p class="eyebrow">${t('Today')}</p>
          <h3>${today >= goal ? t('Daily goal reached') : today ? tn(goal - today, '{n} more answer to go', '{n} more answers to go') : t('Goal: {n} answers', { n: goal })}</h3>
          <p class="streak">${icon.flame()} ${days ? t('{n}-day streak', { n: days }) : t('Start a streak today')}</p>
        </div>
      </div>
      <ol class="week" aria-label="${t('Last 7 days')}">${week}</ol>
      <a class="btn primary block" href="${nextStep.href}">${esc(nextStep.label)}</a>
    </section>

    <section class="card word-card">
      <div class="wc-top"><p class="eyebrow">${t('Word right now')}</p>${isChecked(word, progress) ? `<span class="badge ok">${t('Learned')}</span>` : ''}</div>
      ${wordHeader(word)}
      <p class="meta">${esc(word.rom)} · ${posLabel(word.pos)}</p>
      <ol class="wc-glosses">${word.senses
        .map((s, i) => `<li class="wc-gloss">${word.senses.length > 1 ? `<small>${i + 1}</small>` : ''}${esc(glossText(s.gloss))}</li>`)
        .join('')}</ol>
      <div class="wc-example">
        <div class="ko-line"><p class="ko" ${la}>${highlight(firstEx)}</p>${speakButton(firstEx.ko)}</div>
        ${pyLine(firstEx.rom)}
        ${transl(firstEx.en)}
      </div>
      <div class="wc-actions">
        <a class="btn" href="#word=${word.id}">${t('All examples')}</a>
        ${checkButton(word)}
      </div>
    </section>

    <p class="section-label">${t('Practise')}</p>
    <nav class="group practice-list">
      ${practiceRow(
        checkedTotal ? (total ? '#quiz' : '#quiz=extra') : '#words',
        icon.layers(),
        t('Word quiz'),
        !checkedTotal
          ? t('Mark words as learned to build your quiz')
          : total
            ? tn(total, '{d} due · {n} question ready', '{d} due · {n} questions ready', { d: session.due.length })
            : t('All caught up · extra practice'),
      )}
      ${practiceRow(
        gDue.length ? '#greview' : '#grammar',
        icon.grammar(),
        t('Grammar'),
        gDue.length ? `${tn(gDue.length, '{n} pattern due:', '{n} patterns due:')} <span ${la}>${gDue.slice(0, 2).map((p) => esc(p.title)).join(', ')}${gDue.length > 2 ? ' …' : ''}</span>` : t('{n} patterns · nothing due', { n: grammar.points.length }),
      )}
      ${practiceRow('#listen', icon.speaker(), t('Listening test'), lt ? t('Last {a}/{n} · best {b}/{n}', { a: lt.last, b: lt.best, n: lt.of }) : t('10 questions by ear'))}
      ${practiceRow('#write', icon.pen(), t('Writing practice'), wt ? t('Last {a}/{n} · best {b}/{n}', { a: wt.last, b: wt.best, n: wt.of }) : t('10 questions typed in {language}'))}
      ${practiceRow('#talks', icon.bubbles(), t('Conversations'), t('Just listen, text hidden'))}
    </nav>

    <section class="card path">
      <div class="path-top">
        <span class="eyebrow">${esc(tier.name)} · ${esc(tier.topik)}</span>
        <b>${learned.toLocaleString()}<small> / ${tier.targetWords.toLocaleString()}</small></b>
      </div>
      ${bar(learned, tier.targetWords, t('{x} progress', { x: tier.name }))}
      <p class="milestone"><b>${t('Next: {n} words.', { n: next.words })}</b> ${esc(next.goal)}</p>
      ${levelRows}
      ${
        unit
          ? `<a class="unit-link" href="#words=${unit.id}">
              <span class="unit-num">${unit.id}</span>
              <span class="ul-text"><b>${esc(unit.title)}</b><span>${t('{a} of {b} words left · continue', { a: unitLeft, b: unitWords.length })}</span></span>
              ${icon.chevron()}
            </a>`
          : ''
      }
    </section>`;
}


function renderWord(id: string) {
  const e = vocab.entries.find((x) => x.id === id);
  if (!e) return renderNotFound();
  const unit = levels.units.find((u) => u.id === e.unit);
  const checked = isChecked(e, progress);
  const status = isMastered(e, progress) ? t('Mastered in quizzes') : checked ? t('Learned · in your quiz') : t('Not learned yet');
  app.innerHTML = `
    <header class="sub-top">
      ${testHash ? `<a class="back-link" href="${testHash}">${icon.back()} ${t('Back to test')}</a>` : `<a class="back-link" href="#words=${e.unit}">${icon.back()} ${t('Words')}</a>`}
      ${unit ? `<span class="crumb">${t('Unit {n}', { n: unit.id })} · ${esc(unit.title)}</span>` : ''}
    </header>

    <section class="card word-hero">
      ${wordHeader(e)}
      ${metaChips(e)}
      ${e.note ? `<p class="callout">${esc(e.note)}</p>` : ''}
      <div class="hero-actions">
        ${checkButton(e)}
      </div>
    </section>

    ${e.senses.map((_, i) => senseCard(e, i)).join('')}

    <section class="card extras">
      ${e.forms?.length ? `<div><h3>${t("Forms you'll hear")}</h3><div class="chips">${e.forms.map((f) => `<span class="chip" ${la}>${esc(f)}</span>`).join('')}</div></div>` : ''}
      ${relatedHtml(e)}
      <div class="status-line"><span>${status}</span>${e.review !== 'approved' ? `<span class="badge" title="${t('Not yet checked by a native speaker')}">${t('Draft')}</span>` : `<span class="badge ok">${t('Reviewed')}</span>`}</div>
    </section>`;
}

// Words tab: search + filter on top, then level tabs (Beginner, Intermediate …). Inside a level,
// units are grouped into stages of 10 that fold open; inside a stage, one fold-out section per unit.
const STAGE_SIZE = 10;
const wordsView = {
  query: '',
  filter: 'all' as 'all' | 'todo' | 'learned',
  open: new Set<number>(),
  tier: undefined as string | undefined,
  stages: new Set<string>(),
};

type Unit = Levels['units'][number];

/** Units of a level that have words, in order, cut into stages of 10. */
function stagesOf(tierId: string): Unit[][] {
  const units = levels.units.filter((u) => u.tier === tierId && vocab.entries.some((e) => e.unit === u.id));
  const out: Unit[][] = [];
  for (let i = 0; i < units.length; i += STAGE_SIZE) out.push(units.slice(i, i + STAGE_SIZE));
  return out;
}

const unitDone = (u: Unit) => vocab.entries.every((e) => e.unit !== u.id || isChecked(e, progress));

/** Opens the level, stage and unit that hold `unitId`, or by default the first unit not finished yet. */
function openWordsAt(unitId?: number) {
  const target =
    (unitId !== undefined ? levels.units.find((u) => u.id === unitId) : undefined) ??
    levels.units.find((u) => (!wordsView.tier || u.tier === wordsView.tier) && vocab.entries.some((e) => e.unit === u.id) && !unitDone(u)) ??
    levels.units.find((u) => (!wordsView.tier || u.tier === wordsView.tier) && vocab.entries.some((e) => e.unit === u.id));
  if (!target) return;
  wordsView.tier = target.tier;
  const si = stagesOf(target.tier).findIndex((st) => st.includes(target));
  if (si >= 0) wordsView.stages.add(`${target.tier}:${si}`);
  wordsView.open.add(target.id);
}

function wordRow(e: Entry): string {
  const on = isChecked(e, progress);
  return `<li class="${on ? 'is-on' : ''}">
    <a href="#word=${e.id}">
      <span class="wl-ko" ${la}>${esc(e.lemma)}${e.homograph ? `<sup>${e.homograph}</sup>` : ''}</span>
      <span class="wl-en">${esc(e.senses.map((s) => s.gloss[0]).join(' · '))}</span>
    </a>
    <button class="tick ${on ? 'on' : ''}" data-check="${e.id}" aria-pressed="${on}" aria-label="${esc(on ? t('Unmark {w} as learned', { w: e.lemma }) : t('Mark {w} as learned', { w: e.lemma }))}">${on ? icon.check() : ''}</button>
  </li>`;
}

/** Counter text that follows the filter: "To learn" counts what's left, the others count what's learned. */
function countText(done: number, total: number, long = false): string {
  if (wordsView.filter === 'todo') return long ? t('{a} of {b} left to learn', { a: total - done, b: total }) : t('{n} to learn', { n: total - done });
  return long ? t('{a} of {b} learned', { a: done, b: total }) : t('{a} / {b} learned', { a: done, b: total });
}

function wordsSubText(): string {
  const learned = vocab.entries.filter((e) => isChecked(e, progress)).length;
  return `${countText(learned, vocab.entries.length, true)} · ${t('tap the circle to mark one')}`;
}

function matchesWord(e: Entry): boolean {
  const on = isChecked(e, progress);
  if (wordsView.filter === 'todo' && on) return false;
  if (wordsView.filter === 'learned' && !on) return false;
  const q = wordsView.query.trim().toLowerCase();
  if (!q) return true;
  // English and romanization match from the start of a word ("eat" finds "to eat", not "weather").
  const safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wordStart = new RegExp('(^|[^a-z])' + safe);
  return (
    e.lemma.includes(q) ||
    e.rom.startsWith(q) ||
    (course.id === 'zh' && pinyinPlain(e.rom).startsWith(pinyinPlain(q)) && /[a-z]/.test(q)) ||
    (e.forms ?? []).some((f) => f.includes(q)) ||
    e.senses.some((s) => s.gloss.some((g) => wordStart.test(g.toLowerCase())) || !!s.glossEn?.some((g) => wordStart.test(g.toLowerCase())))
  );
}

function wordsBodyHtml(): string {
  const searching = wordsView.query.trim() !== '';
  if (searching) {
    const hits = vocab.entries.filter(matchesWord);
    return hits.length
      ? `<p class="muted result-count">${tn(hits.length, '{n} word found', '{n} words found')}</p><ul class="word-list">${hits.map(wordRow).join('')}</ul>`
      : `<p class="empty">${esc(t('No words match “{q}”.', { q: wordsView.query }))}</p>`;
  }
  const unitHtml = (u: (typeof levels.units)[number]) => {
      const all = vocab.entries.filter((e) => e.unit === u.id);
      if (!all.length) return '';
      const shown = all.filter(matchesWord);
      const done = all.filter((e) => isChecked(e, progress)).length;
      const complete = done === all.length;
      const open = wordsView.open.has(u.id);
      return `
      <section class="unit-sec ${open ? 'open' : ''}" id="unit-${u.id}">
        <button class="unit-head" data-unit="${u.id}" aria-expanded="${open}">
          <span class="unit-num ${complete ? 'done' : ''}">${complete ? icon.check() : u.id}</span>
          <span class="unit-info">
            <span class="unit-title">${esc(u.title)}</span>
            <span class="unit-meta">${countText(done, all.length)}</span>
            ${bar(done, all.length, u.title)}
          </span>
          ${icon.chevron()}
        </button>
        ${
          open
            ? `<div class="unit-body">
                <p class="unit-goal">${esc(u.goal)}</p>
                ${shown.length ? `<ul class="word-list">${shown.map(wordRow).join('')}</ul>` : `<p class="empty">${t('Nothing here for this filter.')}</p>`}
                <button class="btn small block" data-markall="${u.id}">${complete ? t('Unmark all in this unit') : t('Mark all in this unit as learned')}</button>
              </div>`
            : ''
        }
      </section>`;
  };
  const tiers = levels.tiers.filter((t) => stagesOf(t.id).length);
  const tier = tiers.find((t) => t.id === wordsView.tier) ?? tiers[0];
  if (!tier) return '';
  const tabs =
    tiers.length > 1
      ? `<div class="segmented level-tabs" role="tablist" aria-label="${t('Level')}">${tiers
          .map((t) => `<button role="tab" aria-selected="${t === tier}" data-tier="${t.id}">${esc(t.name)}</button>`)
          .join('')}</div>`
      : '';
  const words = vocab.entries.filter((e) => e.tier === tier.id);
  const done = words.filter((e) => isChecked(e, progress)).length;

  const stageHtml = (units: Unit[], i: number) => {
    const key = `${tier.id}:${i}`;
    const open = wordsView.stages.has(key);
    const all = vocab.entries.filter((e) => units.some((u) => u.id === e.unit));
    const sDone = all.filter((e) => isChecked(e, progress)).length;
    const complete = sDone === all.length;
    const range = units.length > 1 ? t('Units {a}–{b}', { a: units[0].id, b: units[units.length - 1].id }) : t('Unit {n}', { n: units[0].id });
    const topics = units.map((u) => u.title).join(' · ');
    return `
      <section class="stage ${open ? 'open' : ''}">
        <button class="stage-head" data-stage="${key}" aria-expanded="${open}">
          <span class="stage-num ${complete ? 'done' : ''}">${complete ? icon.check() : i + 1}</span>
          <span class="stage-info">
            <span class="stage-title">${t('Stage {n}', { n: i + 1 })} <small>${range}</small></span>
            <span class="stage-topics">${esc(topics)}</span>
            <span class="stage-meta">${countText(sDone, all.length)}</span>
            ${bar(sDone, all.length, t('Stage {n}', { n: i + 1 }))}
          </span>
          ${icon.chevron()}
        </button>
        ${open ? `<div class="stage-body">${units.map(unitHtml).join('')}</div>` : ''}
      </section>`;
  };

  return `${tabs}
    <p class="tier-sub">${esc(tier.topik)} · ${countText(done, words.length)}</p>
    ${stagesOf(tier.id).map(stageHtml).join('')}`;
}

let lastWordsUnit: number | undefined;

function renderWords(unitId?: number) {
  // Only act on a unit link when it is newly followed, not on every re-render.
  const followUnit = unitId !== undefined && unitId !== lastWordsUnit;
  lastWordsUnit = unitId;
  if (followUnit) openWordsAt(unitId);
  else if (!wordsView.tier) openWordsAt();
  app.innerHTML = `
    <header class="page-head">
      <div>
        <h1>${t('Words')}</h1>
        <p class="sub" id="words-sub">${esc(wordsSubText())}</p>
      </div>
    </header>
    <div class="words-tools">
      <label class="search">${icon.search()}<input type="search" id="word-search" placeholder="${t('Search {language} or English')}" value="${esc(wordsView.query)}" autocomplete="off" aria-label="${t('Search words')}" /></label>
      <div class="segmented small" role="radiogroup" aria-label="${t('Show')}">
        ${(['all', 'todo', 'learned'] as const)
          .map((f) => `<button role="radio" aria-checked="${wordsView.filter === f}" data-filter="${f}">${{ all: t('All'), todo: t('To learn'), learned: t('Learned') }[f]}</button>`)
          .join('')}
      </div>
    </div>
    <div id="words-body">${wordsBodyHtml()}</div>`;

  const body = app.querySelector<HTMLElement>('#words-body')!;
  const sub = app.querySelector<HTMLElement>('#words-sub')!;
  const refresh = () => {
    body.innerHTML = wordsBodyHtml();
    sub.textContent = wordsSubText();
  };
  app.querySelector<HTMLInputElement>('#word-search')!.addEventListener('input', (ev) => {
    wordsView.query = (ev.target as HTMLInputElement).value;
    refresh();
  });
  app.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((b) =>
    b.addEventListener('click', () => {
      wordsView.filter = b.dataset.filter as typeof wordsView.filter;
      app.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      refresh();
    }),
  );
  body.addEventListener('click', async (ev) => {
    const tab = (ev.target as HTMLElement).closest<HTMLElement>('[data-tier]');
    if (tab) {
      wordsView.tier = tab.dataset.tier;
      // First visit to a level: open where the learner is up to in it.
      if (![...wordsView.stages].some((k) => k.startsWith(`${wordsView.tier}:`))) openWordsAt();
      refresh();
      return;
    }
    const stage = (ev.target as HTMLElement).closest<HTMLElement>('[data-stage]');
    if (stage) {
      const key = stage.dataset.stage!;
      if (wordsView.stages.has(key)) wordsView.stages.delete(key);
      else wordsView.stages.add(key);
      refresh();
      return;
    }
    const head = (ev.target as HTMLElement).closest<HTMLElement>('[data-unit]');
    if (head) {
      const id = Number(head.dataset.unit);
      if (wordsView.open.has(id)) wordsView.open.delete(id);
      else wordsView.open.add(id);
      refresh();
      return;
    }
    const all = (ev.target as HTMLElement).closest<HTMLElement>('[data-markall]');
    if (all) {
      const ids = vocab.entries.filter((e) => e.unit === Number(all.dataset.markall)).map((e) => e.id);
      const markOn = !ids.every((id) => progress.learned[id]);
      let next = progress;
      for (const id of ids) next = setLearned(next, id, markOn, new Date());
      await commit(next);
      const y = window.scrollY;
      renderWords();
      window.scrollTo(0, y);
    }
  });
  if (followUnit) document.getElementById(`unit-${unitId}`)?.scrollIntoView({ block: 'start' });
}

const RATES: [string, number][] = [[tk('Slow'), 0.7], [tk('Normal'), 0.9], [tk('Fast'), 1.05]];

function voiceSettingsHtml(): string {
  if (!voicesSupported()) return `<div class="row-stack"><p>${t('This browser cannot speak {language}.', { language: courseName() })}</p></div>`;
  const voices = courseVoices();
  const current = voices.find((v) => v.voiceURI === progress.settings.voice) ?? voices[0];
  const label = (v: SpeechSynthesisVoice) => `${v.name}${quality(v) === 'best' ? ' ★' : ''}`;
  const rate = progress.settings.rate ?? 0.9;
  const hasGood = voices.some((v) => quality(v) === 'best');
  return `
    <div class="row-stack">
      <div class="row-text"><b>${t('Voice')}</b><span>${voices.length ? tn(voices.length, '{n} {language} voice on this phone · ★ = most natural', '{n} {language} voices on this phone · ★ = most natural', { language: courseName() }) : t('No {language} voice found yet.', { language: courseName() })}</span></div>
      ${voices.length ? `<select id="voice-pick" class="select">${voices.map((v) => `<option value="${esc(v.voiceURI)}" ${v === current ? 'selected' : ''}>${esc(label(v))}</option>`).join('')}</select>` : ''}
      <div class="segmented" role="radiogroup" aria-label="${t('Speed')}">${RATES.map(([n, r]) => `<button role="radio" aria-checked="${Math.abs(rate - r) < 0.01}" data-rate="${r}">${t(n)}</button>`).join('')}</div>
      <button class="btn block" id="voice-test">${icon.speaker()} ${t('Test voice')}</button>
    </div>
    ${hasGood ? '' : `<div class="row-stack"><p>${t('<b>Get a more natural voice (free):</b> on your iPhone open <b>Settings → Accessibility → Spoken Content → Voices → {voices}</b>, download a voice marked <b>Enhanced</b> or <b>Premium</b> (for example {example}), then reopen this app and pick it above.', course.id === 'zh' ? { voices: 'Chinese (China mainland)', example: 'Tingting' } : { voices: 'Korean', example: 'Yuna' })}</p></div>`}`;
}

function renderSettings() {
  const dataUrl = new URL('vocab.json', location.href).href;
  const appUrl = location.href.split('#')[0];
  const approved = vocab.entries.filter((e) => e.review === 'approved').length;
  const row = (ic: string, title: string, sub: string, tail = '') =>
    `<span class="row-icon">${ic}</span><span class="row-text"><b>${title}</b><span>${sub}</span></span>${tail}`;
  app.innerHTML = `
    <header class="page-head"><h1>${t('Settings')}</h1></header>

    ${courseRowHtml()}
    ${langRowHtml()}

    <p class="section-label">${t('Quiz')}</p>
    <div class="group">
      <div class="row-stack">
        <div class="row-text"><b>${t('Daily goal')}</b><span>${t('Answers a day: word quiz, grammar and listening all count.')}</span></div>
        <div class="segmented" role="radiogroup" aria-label="${t('Daily goal')}">${DAILY_GOALS
          .map((n) => `<button role="radio" aria-checked="${dailyGoal(progress) === n}" data-goal="${n}">${n}</button>`)
          .join('')}</div>
      </div>
      <div class="row-stack">
        <div class="row-text"><b>${t('Questions per quiz')}</b><span>${t('Each meaning of a learned word is one question.')}</span></div>
        <div class="segmented" role="radiogroup" aria-label="${t('Questions per quiz')}">${[10, 20, 30, 50]
          .map((n) => `<button role="radio" aria-checked="${progress.settings.quizSize === n}" data-size="${n}">${n}</button>`)
          .join('')}</div>
      </div>
      <div class="row-stack">
        <div class="row-text"><b>${t('Listening questions')}</b><span>${t("About 1 in 4 questions plays a sentence for you to understand by ear. Turn off when you can't play sound.")}</span></div>
        <div class="segmented" role="radiogroup" aria-label="${t('Listening questions')}">${[true, false]
          .map((on) => `<button role="radio" aria-checked="${(progress.settings.listening !== false) === on}" data-listen="${on}">${on ? t('On') : t('Off')}</button>`)
          .join('')}</div>
      </div>
      <div class="row-stack">
        <div class="row-text"><b>${t('Typing questions')}</b><span>${t('About 1 in 5 review questions shows the meaning and asks you to type the {language} word. Needs a {language} keyboard.')}</span></div>
        <div class="segmented" role="radiogroup" aria-label="${t('Typing questions')}">${[true, false]
          .map((on) => `<button role="radio" aria-checked="${(progress.settings.writing !== false) === on}" data-write="${on}">${on ? t('On') : t('Off')}</button>`)
          .join('')}</div>
      </div>
    </div>

    <p class="section-label">${t('Pronunciation')}</p>
    <div class="group">${voiceSettingsHtml()}</div>

    <p class="section-label">${t('Home-screen widget')}</p>
    <div class="group">
      <div class="row-item">${row(icon.layers(), t('Word list address'), esc(dataUrl), `<button class="copy-btn" data-copy="${esc(dataUrl)}">${icon.copy()} ${t('Copy')}</button>`)}</div>
      <div class="row-item">${row(icon.home(), t('App address'), esc(appUrl), `<button class="copy-btn" data-copy="${esc(appUrl)}">${icon.copy()} ${t('Copy')}</button>`)}</div>
    </div>

    <p class="section-label">${t('Your progress')}</p>
    <div class="group">
      <button class="row-item" id="export">${row(icon.download(), t('Export backup'), t('Save your progress as a file'), icon.chevron())}</button>
      <label class="row-item">${row(icon.upload(), t('Import backup'), t('Restore from a saved file'), icon.chevron())}<input type="file" id="import" accept="application/json,.json" hidden /></label>
      <button class="row-item danger" id="reset">${row(icon.trash(), t('Reset progress'), t('Delete everything on this phone'))}</button>
    </div>

    <p class="section-label">${t('About the words')}</p>
    <div class="group">
      <div class="row-item">${row(icon.book(), t('Words'), t('Ordered by how often they come up in conversation'), `<span class="value">${vocab.entries.length}</span>`)}</div>
      <div class="row-item">${row(icon.check(), t('Checked by a native speaker'), t('Unreviewed entries are marked Draft'), `<span class="value">${approved}/${vocab.entries.length}</span>`)}</div>
      <a class="row-item" href="#review">${row(icon.bubbles(), t('Review sentences'), t('For a {language} speaker: check the sentences and send back a file'), `<span class="value">${t('{n} done', { n: Object.keys(progress.reviews ?? {}).length })}</span>${icon.chevron()}`)}</a>
    </div>
    <p class="foot-note">${t('Saved on this phone')}${persisted ? ` · ${t('protected storage')}` : ''} · ${t('data v{v}', { v: vocab.meta.version })}</p>`;

  app.querySelectorAll<HTMLButtonElement>('[data-course]').forEach((b) => b.addEventListener('click', () => chooseCourse(b.dataset.course as CourseId)));
  app.querySelectorAll<HTMLButtonElement>('[data-pinyin]').forEach((b) =>
    b.addEventListener('click', async () => {
      await commit({ ...progress, settings: { ...progress.settings, pinyin: b.dataset.pinyin === 'true' } });
      renderSettings();
    }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) =>
    b.addEventListener('click', () => chooseLang(b.dataset.lang as Lang)),
  );

  app.querySelector<HTMLSelectElement>('#voice-pick')?.addEventListener('change', async (ev) => {
    await commit({ ...progress, settings: { ...progress.settings, voice: (ev.target as HTMLSelectElement).value } });
    speak(course.voiceTest[0]);
  });
  app.querySelectorAll<HTMLButtonElement>('[data-rate]').forEach((b) =>
    b.addEventListener('click', async () => {
      await commit({ ...progress, settings: { ...progress.settings, rate: Number(b.dataset.rate) } });
      app.querySelectorAll<HTMLButtonElement>('[data-rate]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      speak(course.voiceTest[1]);
    }),
  );
  app.querySelector('#voice-test')?.addEventListener('click', () => speak(course.voiceTest[2]));
  app.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(b.dataset.copy!);
        b.innerHTML = `${icon.check()} ${t('Copied')}`;
      } catch {
        prompt(t('Copy this address:'), b.dataset.copy!);
      }
    }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-size]').forEach((b) =>
    b.addEventListener('click', async () => {
      await commit({ ...progress, settings: { ...progress.settings, quizSize: Number(b.dataset.size) } });
      renderSettings();
    }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-goal]').forEach((b) =>
    b.addEventListener('click', async () => {
      await commit({ ...progress, settings: { ...progress.settings, dailyGoal: Number(b.dataset.goal) } });
      renderSettings();
    }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-listen]').forEach((b) =>
    b.addEventListener('click', async () => {
      await commit({ ...progress, settings: { ...progress.settings, listening: b.dataset.listen === 'true' } });
      renderSettings();
    }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-write]').forEach((b) =>
    b.addEventListener('click', async () => {
      await commit({ ...progress, settings: { ...progress.settings, writing: b.dataset.write === 'true' } });
      renderSettings();
    }),
  );
  app.querySelector('#export')!.addEventListener('click', () => {
    const payload = { ...progress, course: course.id, known: knownWordIds(vocab.entries, progress), exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${course.id === 'zh' ? 'chinese' : 'korean'}-progress-${new Date().toISOString().slice(0, 10)}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  app.querySelector<HTMLInputElement>('#import')!.addEventListener('change', async (ev) => {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text());
      const from = importCheck(raw, course.id);
      if (from !== 'ok') return alert(t('This backup is from the {language} course. Switch to that course in Settings first, then import it.', { language: lang() === 'zh' ? { ko: '韩语', zh: '中文' }[from] : COURSES[from].name }));
      const next = normalise(raw);
      if (!confirm(t('Replace your current progress with this file ({n} cards)?', { n: Object.keys(next.cards).length }))) return;
      await commit({ ...next, settings: { ...next.settings, lang: next.settings.lang ?? progress.settings.lang } });
      alert(t('Progress imported.'));
      if (lang() !== (progress.settings.lang ?? 'en')) return location.reload();
      renderSettings();
    } catch (e) {
      alert(t('Could not import: {e}', { e: (e as Error).message }));
    }
  });
  app.querySelector('#reset')!.addEventListener('click', async () => {
    if (!confirm(t('Delete all your progress on this phone? This cannot be undone unless you exported a backup.'))) return;
    await commit({ version: 1, cards: {}, days: {}, learned: {}, settings: progress.settings, ...(progress.reviews ? { reviews: progress.reviews } : {}) });
    renderSettings();
  });
}

// ---------- Reader: paste Korean text, see which words you know ----------

const SAMPLE_TEXT = course.sample;
const READER_KEY = course.id === 'ko' ? 'reader-text' : `reader-text:${course.id}`;
const analyseText = (text: string, index: ReaderIndex) => (course.id === 'zh' ? analyseZh(text, index) : analyse(text, index));

const readerView: { text: string; sel?: number } = { text: '' };
let readerIndex: ReaderIndex | undefined;
let entryById: Map<string, Entry> | undefined;

try {
  readerView.text = localStorage.getItem(READER_KEY) ?? '';
} catch {
  /* storage blocked: start empty */
}

function saveReaderText() {
  try {
    localStorage.setItem(READER_KEY, readerView.text);
  } catch {
    /* storage blocked: the text just isn't remembered */
  }
}

type WordStatus = 'known' | 'todo' | 'unknown';

function tokenStatus(t: Token): WordStatus {
  if (!t.ids.length) return 'unknown';
  // When the words around it picked the meaning, only that meaning counts.
  const ids = t.byContext ? t.ids.slice(0, 1) : t.ids;
  return ids.some((id) => { const e = entryById!.get(id); return e && isChecked(e, progress); }) ? 'known' : 'todo';
}

function readerSheet(t: Token): string {
  // `t` is the token here, so the translator is `tr`.
  const tr = translate;
  const status = tokenStatus(t);
  const label = { known: tr('Learned'), todo: tr('In the app · not learned yet'), unknown: tr('Not in the app yet') }[status];
  const entries = t.ids.map((id) => entryById!.get(id)).filter(Boolean) as Entry[];
  const parts = t.parts && t.parts.length > 1
    ? `<p class="rs-parts"><span ${la}>${esc(t.text)}</span> = ${t.parts
        .map((p) => `<span class="rs-part"><b ${la}>${esc(p.f)}</b>${p.g && shownGloss(p.g) ? ` <small>${grammarGloss(p, 'rs-g')}</small>` : ''}</span>`)
        .join(' + ')}</p>`
    : '';
  return `
    <div class="reader-sheet" role="dialog" aria-label="${esc(t.text)}">
      <div class="rs-head">
        <div><h2 ${la}>${esc(t.text)}</h2><span class="rs-status s-${status}">${label}</span></div>
        <button class="icon-btn" id="rs-close" aria-label="${tr('Close')}">${icon.close()}</button>
      </div>
      ${parts}
      ${!t.sure && entries.length ? `<p class="rs-note">${tr('Best guess from the word ending, so it may be a different word.')}</p>` : ''}
      ${
        entries.length > 1
          ? `<p class="rs-note">${t.byContext ? tr('This spelling has more than one meaning. The first one fits the words around it best.') : tr('This spelling has more than one meaning. Pick the one that fits.')}</p>`
          : ''
      }
      ${entries
        .map(
          (e, ei) => `
        <div class="rs-entry ${t.byContext && ei === 0 ? 'rs-best' : ''}">
          ${t.byContext && ei === 0 ? `<span class="badge ok rs-best-tag">${tr('Best fit here')}</span>` : ''}
          <div class="rs-entry-top">
            <a href="#word=${e.id}" class="rs-lemma" ${la}>${esc(e.lemma)}${homographTag(e)}</a>
            <span class="chip pos">${esc(posLabel(e.pos))}</span>
            ${speakButton(e.lemma)}
          </div>
          <p class="rs-gloss">${esc(e.senses.map((s) => glossText(s.gloss)).join(' · '))}</p>
          <div class="rs-actions">${checkButton(e)}<a class="btn small" href="#word=${e.id}">${tr('Open word')}</a></div>
        </div>`,
        )
        .join('')}
      ${!entries.length ? `<p class="rs-note">${tr("This word isn't in the app's list yet. It may be a name, a harder word, or a form the Reader can't take apart.")}</p>${speakButton(t.text, true)}` : ''}
    </div>`;
}

/** Share (0–100) of a text's words that the learner has learned. */
function knownShare(text: string): number {
  const words = analyseText(text, readerIndex!).filter((t) => t.kind === 'word');
  return words.length ? Math.round((words.filter((t) => tokenStatus(t) === 'known').length / words.length) * 100) : 0;
}


function savedTextsHtml(): string {
  const list = progress.texts ?? [];
  if (!list.length) return '';
  return `<p class="section-label">${t('Saved texts · {n}', { n: list.length })}</p>
    <section class="card saved-texts"><ul>${list
      .map((t) => {
        const now = knownShare(t.text);
        const up = now - t.knewAtSave;
        return `<li class="${t.text === readerView.text.trim() ? 'on' : ''}">
          <button class="st-open" data-text-open="${t.id}">
            <b ${la}>${esc(t.title)}</b>
            <span>${dateText(new Date(t.at), { day: 'numeric', month: 'short' })} · ${translate('you know {n}%', { n: now })}${up > 0 ? ` <em class="st-up">${translate('+{n} since saved', { n: up })}</em>` : ''}</span>
          </button>
          <button class="icon-btn st-del" data-text-del="${t.id}" aria-label="${translate('Delete saved text')}">${icon.close()}</button>
        </li>`;
      })
      .join('')}</ul></section>`;
}

function renderReader() {
  readerIndex ??= buildIndex(vocab.entries, breakdown);
  entryById ??= new Map(vocab.entries.map((e) => [e.id, e]));
  const tokens = readerView.text.trim() ? analyseText(readerView.text, readerIndex) : [];
  const wordTokens = tokens.filter((t) => t.kind === 'word');
  const count = { known: 0, todo: 0, unknown: 0 };
  for (const t of wordTokens) count[tokenStatus(t)]++;
  const pct = wordTokens.length ? Math.round((count.known / wordTokens.length) * 100) : 0;
  // Words to learn: each entry once, in the order they first appear.
  const toLearn: Entry[] = [];
  for (const t of wordTokens) {
    if (tokenStatus(t) !== 'todo') continue;
    const e = entryById.get(t.ids[0]);
    if (e && !toLearn.includes(e)) toLearn.push(e);
  }
  const sel = readerView.sel !== undefined ? tokens[readerView.sel] : undefined;

  const textHtml = tokens
    .map((t, i) =>
      t.kind === 'word'
        ? `<button class="rw s-${tokenStatus(t)} ${t.sure ? '' : 'guess'} ${i === readerView.sel ? 'sel' : ''}" data-ti="${i}">${esc(t.text)}</button>`
        : esc(t.text).replace(/\n/g, '<br>'),
    )
    .join('');

  app.innerHTML = `
    <header class="page-head">
      <div>
        <h1>${t('Read')}</h1>
        <p class="sub">${t('Paste {language} text to see which words you know.')}</p>
      </div>
    </header>
    <section class="card reader-input">
      <textarea id="reader-text" ${la} rows="4" placeholder="${course.id === 'zh' ? '在这里粘贴' : '여기에 붙여 넣으세요'} · ${t('Paste {language} text here', { language: courseName() })}" aria-label="${t('{language} text', { language: courseName() })}">${esc(readerView.text)}</textarea>
      <div class="reader-actions">
        ${'clipboard' in navigator && typeof navigator.clipboard?.readText === 'function' ? `<button class="btn small" id="reader-paste">${icon.copy()} ${t('Paste')}</button>` : ''}
        <button class="btn small" id="reader-sample">${t('Try an example')}</button>
        ${readerView.text ? `<button class="btn small" id="reader-clear">${icon.trash()} ${t('Clear')}</button>` : ''}
        ${
          readerView.text.trim()
            ? isSaved(progress.texts ?? [], readerView.text)
              ? `<span class="btn small saved-badge">${icon.check()} ${t('Saved')}</span>`
              : `<button class="btn small" id="reader-save">${icon.download()} ${t('Save')}</button>`
            : ''
        }
      </div>
    </section>
    ${
      wordTokens.length
        ? `<section class="card reader-stats">
            <div class="rs-score"><b>${pct}%</b><span>${tn(wordTokens.length, 'You know {k} of {n} word', 'You know {k} of {n} words', { k: count.known })}</span></div>
            ${bar(count.known, wordTokens.length, t('Words you know in this text'))}
            <div class="reader-legend">
              <span><i class="dot s-known"></i>${t('Learned')} ${count.known}</span>
              <span><i class="dot s-todo"></i>${t('To learn')} ${count.todo}</span>
              <span><i class="dot s-unknown"></i>${t('Not in app')} ${count.unknown}</span>
            </div>
          </section>
          <section class="card reader-out" ${la}>${textHtml}</section>
          <p class="muted reader-hint">${t('Tap a word to see its meaning. A dotted line means the match is a guess.')}</p>
          ${
            toLearn.length
              ? `<p class="section-label">${t('Words to learn in this text · {n}', { n: toLearn.length })}</p>
                 <section class="card reader-list">
                   <ul class="word-list">${toLearn.map(wordRow).join('')}</ul>
                   <button class="btn small block" id="reader-markall">${t('Mark all {n} as learned', { n: toLearn.length })}</button>
                 </section>`
              : ''
          }`
        : readerView.text.trim()
          ? `<p class="empty">${t('No {language} words found in this text.')}</p>`
          : ''
    }
    ${savedTextsHtml()}
    ${sel?.kind === 'word' ? `<div class="reader-scrim" id="rs-scrim"></div>${readerSheet(sel)}` : ''}`;

  const area = app.querySelector<HTMLTextAreaElement>('#reader-text')!;
  let timer: number | undefined;
  area.addEventListener('input', () => {
    readerView.text = area.value;
    readerView.sel = undefined;
    saveReaderText();
    // Re-read the text shortly after typing stops, keeping the cursor in the box.
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      const { selectionStart, selectionEnd } = area;
      renderReader();
      const next = app.querySelector<HTMLTextAreaElement>('#reader-text')!;
      next.focus();
      next.setSelectionRange(selectionStart, selectionEnd);
    }, 500);
  });
  const setText = (text: string) => {
    readerView.text = text;
    readerView.sel = undefined;
    saveReaderText();
    renderReader();
  };
  app.querySelector('#reader-sample')?.addEventListener('click', () => setText(SAMPLE_TEXT));
  app.querySelector('#reader-save')?.addEventListener('click', async () => {
    await commit({ ...progress, texts: saveText(progress.texts ?? [], readerView.text, pct, new Date()) });
    renderReader();
  });
  app.querySelectorAll<HTMLButtonElement>('[data-text-open]').forEach((b) =>
    b.addEventListener('click', () => {
      const t = progress.texts?.find((x) => x.id === b.dataset.textOpen);
      if (t) setText(t.text);
    }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-text-del]').forEach((b) =>
    b.addEventListener('click', async () => {
      const t = progress.texts?.find((x) => x.id === b.dataset.textDel);
      if (!t || !confirm(translate('Delete the saved text "{x}"?', { x: t.title }))) return;
      await commit({ ...progress, texts: removeText(progress.texts ?? [], t.id) });
      const y = window.scrollY;
      renderReader();
      window.scrollTo(0, y);
    }),
  );
  app.querySelector('#reader-clear')?.addEventListener('click', () => setText(''));
  app.querySelector('#reader-paste')?.addEventListener('click', async () => {
    try {
      setText(await navigator.clipboard.readText());
    } catch {
      area.focus(); // clipboard blocked: let the user paste into the box
    }
  });
  app.querySelectorAll<HTMLButtonElement>('.rw').forEach((b) =>
    b.addEventListener('click', () => {
      const i = Number(b.dataset.ti);
      readerView.sel = readerView.sel === i ? undefined : i;
      const y = window.scrollY;
      renderReader();
      window.scrollTo(0, y);
    }),
  );
  const closeSheet = () => {
    readerView.sel = undefined;
    const y = window.scrollY;
    renderReader();
    window.scrollTo(0, y);
  };
  app.querySelector('#rs-close')?.addEventListener('click', closeSheet);
  app.querySelector('#rs-scrim')?.addEventListener('click', closeSheet);
  app.querySelector('#reader-markall')?.addEventListener('click', async () => {
    let next = progress;
    for (const e of toLearn) next = setLearned(next, e.id, true, new Date());
    await commit(next);
    const y = window.scrollY;
    renderReader();
    window.scrollTo(0, y);
  });
}

// ---------- Grammar: notes and practice ----------

function grammarScore(id: string): string {
  const r = progress.grammar?.[id];
  return r
    ? `<span class="badge ${r.best >= 8 ? 'ok' : ''}">${t('Best {n}/10', { n: r.best })}</span><span class="g-due">${t('Review {when}', { when: dueText(r) })}</span>`
    : `<span class="badge">${t('Not practised')}</span>`;
}

/** Practised grammar points due for review now. */
function grammarDue(): GrammarPoint[] {
  const ids = duePoints(progress.grammar, grammar.points.map((p) => p.id), new Date());
  return ids.map((id) => grammar.points.find((p) => p.id === id)!);
}

/** How many points one review session covers (2 questions each). */
const REVIEW_POINTS = 5;

/** The list is shown in sets of 10: name, first index, end index. */
const GRAMMAR_SETS: [string, number, number][] = [
  [tk('Set 1 · Building sentences'), 0, 10],
  [tk('Set 2 · Saying more'), 10, 20],
  [tk('Set 3 · Connecting and reacting'), 20, 30],
  [tk('Set 4 · Sounding natural'), 30, 40],
  [tk('Set 5 · Little words and more'), 40, 50],
  [tk('Set 6 · Speech styles and everyday patterns'), 50, 60],
  [tk('Set 7 · Experience, intention and nuance'), 60, 70],
  [tk('Set 8 · Linking, timing and reasons'), 70, 80],
  [tk('Set 9 · Tendencies, decisions and causes'), 80, 90],
  [tk('Set 10 · Plans, guesses and reactions'), 90, 100],
  [tk('Set 11 · States, changes and styles'), 100, 110],
  [tk('More patterns'), 110, Infinity],
];

function renderGrammarList() {
  const done = grammar.points.filter((p) => progress.grammar?.[p.id]).length;
  app.innerHTML = `
    <header class="page-head">
      <div>
        <h1>${t('Grammar')}</h1>
        <p class="sub">${t('{n} key patterns · {d} practised · read a note, then practise it', { n: grammar.points.length, d: done })}</p>
      </div>
    </header>
    ${(() => {
      const due = grammarDue();
      return due.length
        ? `<section class="card cta g-review-cta">
            <div class="cta-text"><h3>${t('Review')}</h3><p>${tn(due.length, '{n} pattern to review:', '{n} patterns to review:')} <span ${la}>${due.slice(0, 3).map((p) => esc(p.title)).join(', ')}${due.length > 3 ? ' …' : ''}</span></p></div>
            <a class="btn primary" href="#greview">${t('Review')}</a>
          </section>`
        : '';
    })()}
    <p class="muted g-intro">${(course.id === 'zh' ? t('Chinese words never change their form: word order and little words like 了, 吗 and 的 do the work. Start at the top: each one builds on the last.') : t('Words carry meaning, but the endings and little words stuck to them tell you who did what, when, and why. Start at the top: each one builds on the last.'))}</p>
    ${(grammar.sets?.map((x): [string, number, number] => [x.name, x.from, x.to]) ?? GRAMMAR_SETS).map(([name, from, to]) => {
      const set = grammar.points.slice(from, to);
      if (!set.length) return '';
      return `<p class="section-label">${esc(t(name))} · ${t('{a}/{b} practised', { a: set.filter((p) => progress.grammar?.[p.id]).length, b: set.length })}</p>
        <ol class="g-list" start="${from + 1}">${set
          .map(
            (p, i) => `<li><a class="card g-item" href="#grammar=${p.id}">
              <span class="unit-num">${from + i + 1}</span>
              <span class="g-item-text"><b ${la}>${esc(p.title)}</b><span>${esc(p.meaning)}</span>${grammarScore(p.id)}</span>
              ${icon.chevron()}
            </a></li>`,
          )
          .join('')}</ol>`;
    }).join('')}`;
}

function renderGrammarPoint(id: string) {
  const i = grammar.points.findIndex((p) => p.id === id);
  if (i < 0) return renderNotFound();
  const p = grammar.points[i];
  const prev = grammar.points[i - 1];
  const next = grammar.points[i + 1];
  // Real sentences from the app: from learned words first, then Beginner words.
  const rank = (key: string) => {
    const e = entryById!.get(key.split(':')[0]);
    return !e ? 0 : progress.learned[e.id] ? 2 : e.tier === levels.tiers[0].id ? 1 : 0;
  };
  entryById ??= new Map(vocab.entries.map((e) => [e.id, e]));
  const real = findExamples(p, breakdown, sentenceByKey, 4, rank);
  const markWord = (ko: string, word: string) => {
    const at = ko.indexOf(word);
    return at < 0 ? esc(ko) : esc(ko.slice(0, at)) + `<mark>${esc(word)}</mark>` + esc(ko.slice(at + word.length));
  };
  app.innerHTML = `
    <header class="sub-top">
      ${testHash ? `<a class="back-link" href="${testHash}">${icon.back()} ${t('Back to test')}</a>` : `<a class="back-link" href="#grammar">${icon.back()} ${t('Grammar')}</a>`}
      <span class="crumb">${t('{a} of {b}', { a: i + 1, b: grammar.points.length })}</span>
    </header>

    <section class="card word-hero">
      <h2 class="lemma g-title" ${la}>${esc(p.title)}</h2>
      <p class="g-pattern" ${la}>${esc(p.pattern)}</p>
      <p class="callout">${esc(p.meaning)}</p>
    </section>

    <section class="card">
      <p class="block-label">${t('How it works')}</p>
      <ul class="g-explain">${p.explain.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <p class="block-label">${t('How to form it')}</p>
      <div class="g-forms">${p.forms
        .map((f) => `<div class="g-form"><span>${esc(f.when)}</span><b ${la}>${esc(f.add)}</b><small ${la}>${esc(f.eg)}</small></div>`)
        .join('')}</div>
    </section>

    <section class="card">
      <p class="block-label">${t('Examples')}</p>
      <ul class="examples">${p.examples
        .map((x) => `<li class="example"><div class="ko-line"><p class="ko" ${la}>${esc(x.ko)}</p>${speakButton(x.ko)}</div>${transl(x.en)}</li>`)
        .join('')}</ul>
      ${
        real.length
          ? `<p class="block-label">${t('In sentences from the app')}</p>
             <ul class="examples">${real
               .map(
                 (x) => `<li class="example"><div class="ko-line"><p class="ko" ${la}>${markWord(x.ko, x.word)}</p>${speakButton(x.ko)}</div>
                   ${transl(x.en, `<a href="#word=${x.key.split(':')[0]}">${t('word →')}</a>`)}</li>`,
               )
               .join('')}</ul>`
          : ''
      }
    </section>

    <section class="card cta">
      <div class="cta-text">
        <h3>${t('Practise')}</h3>
        <p>${t('5 questions to understand it, 5 to use it')} · ${grammarScore(p.id)}</p>
      </div>
      <a class="btn primary" href="#gpractice=${p.id}">${t('Start')}</a>
    </section>

    <nav class="g-nav">
      ${prev ? `<a class="btn small" href="#grammar=${prev.id}">${icon.back()} <span ${la}>${esc(prev.title)}</span></a>` : '<span></span>'}
      ${next ? `<a class="btn small" href="#grammar=${next.id}"><span ${la}>${esc(next.title)}</span> ${icon.chevron()}</a>` : ''}
    </nav>`;
}

type GQ = { pid: string } & (
  | { type: 'understand'; ko: string; q: string; options: string[]; answer: number; why: string }
  | { type: 'choose'; ko: string; en: string; options: string[]; answer: number; why: string }
  | { type: 'build'; q: BuildQ; tiles: string[]; picked: number[] }
);

interface GPractice {
  /** The point being practised; for a review, the first of the points reviewed. */
  point: GrammarPoint;
  /** Review: a few questions from each due point, mixed. */
  review?: GrammarPoint[];
  /** Per point in a review: questions asked and answered right. */
  tally?: Record<string, { asked: number; right: number }>;
  items: GQ[];
  i: number;
  stage: 'ask' | 'feedback' | 'done';
  chosen?: number;
  right?: boolean;
  correct: number;
}

let gp: GPractice | null = null;

function startGrammarPractice(id: string) {
  const point = grammar.points.find((p) => p.id === id);
  if (!point) return renderNotFound();
  const items: GQ[] = [...shuffle(point.understand).map((q) => understandQ(point, q)), ...shuffle(point.make).map((q) => makeQ(point, q))];
  gp = { point, items, i: 0, stage: 'ask', correct: 0 };
  renderGrammarPractice();
}

function understandQ(point: GrammarPoint, q: GrammarPoint['understand'][number]): GQ {
  return { pid: point.id, type: 'understand', ko: q.ko, q: q.q, why: q.why, ...shuffledOptions(q.options, q.answer) };
}

function makeQ(point: GrammarPoint, q: GrammarPoint['make'][number]): GQ {
  return q.kind === 'choose'
    ? { pid: point.id, type: 'choose', ko: q.ko, en: q.en, why: q.why, ...shuffledOptions(q.options, q.answer) }
    : { pid: point.id, type: 'build', q, tiles: shuffle([...q.answer, ...q.extra]), picked: [] };
}

/** Review: one understand and one make question from each due point (most overdue first), mixed. */
function startGrammarReview() {
  const due = grammarDue().slice(0, REVIEW_POINTS);
  if (!due.length) {
    app.innerHTML = `<section class="card done"><h1>${t('Nothing to review')}</h1><p>${t("Grammar you've practised comes back here when it's due.")}</p><a class="btn primary block" href="#grammar">${t('All grammar')}</a></section>`;
    return;
  }
  const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
  const items = shuffle(due.flatMap((p) => [understandQ(p, pick(p.understand)), makeQ(p, pick(p.make))]));
  gp = { point: due[0], review: due, tally: {}, items, i: 0, stage: 'ask', correct: 0 };
  renderGrammarPractice();
}

async function gAnswer(right: boolean, chosen?: number) {
  if (!gp || gp.stage !== 'ask') return;
  gp.stage = 'feedback';
  gp.right = right;
  gp.chosen = chosen;
  if (right) gp.correct++;
  if (gp.tally) {
    const pid = gp.items[gp.i].pid;
    const t = (gp.tally[pid] ??= { asked: 0, right: 0 });
    t.asked++;
    if (right) t.right++;
  }
  renderGrammarPractice();
  await commit(logPractice(progress, new Date()));
}

async function gNext() {
  if (!gp) return;
  gp.i++;
  gp.chosen = undefined;
  gp.right = undefined;
  if (gp.i < gp.items.length) {
    gp.stage = 'ask';
    window.scrollTo(0, 0);
    return renderGrammarPractice();
  }
  gp.stage = 'done';
  const now = new Date();
  const records = { ...(progress.grammar ?? {}) };
  if (gp.review && gp.tally) {
    for (const p of gp.review) {
      const t = gp.tally[p.id];
      if (t && records[p.id]) records[p.id] = afterReview(records[p.id], t.right, t.asked, now);
    }
  } else {
    records[gp.point.id] = afterPractice(records[gp.point.id], gp.correct, gp.items.length, now);
  }
  await commit({ ...progress, grammar: records });
  renderGrammarPractice();
}

/** In a review, each question says which pattern it is about. */
function reviewTag(pid: string): string {
  if (!gp?.review) return '';
  const p = grammar.points.find((x) => x.id === pid);
  return p ? ` · <span ${la}>${esc(p.title)}</span>` : '';
}

function renderGrammarPractice() {
  if (!gp) return;
  const total = gp.items.length;
  const head = `<header class="quiz-top">
      <a class="icon-btn" href="${gp.review ? '#grammar' : `#grammar=${gp.point.id}`}" aria-label="${t('Close practice')}">${icon.close()}</a>
      ${bar(gp.i + (gp.stage === 'ask' ? 0 : 1), total, t('Practice progress'))}
      <span class="count">${Math.min(gp.i + 1, total)}/${total}</span>
    </header>`;

  if (gp.stage === 'done' && gp.review) {
    const pct = Math.round((gp.correct / total) * 100);
    const left = grammarDue().length;
    app.innerHTML = `${head}
      <section class="card done">
        <p class="eyebrow">${t('Grammar review')}</p>
        <h1>${pct >= 80 ? t('Great job!') : pct >= 50 ? t('Nice work!') : t('Keep going!')}</h1>
        <div class="score-ring" style="--p:${pct}"><div><b>${gp.correct}/${total}</b></div></div>
        <ul class="g-review-list">${gp.review
          .map((p) => {
            const t = gp!.tally?.[p.id];
            const r = progress.grammar?.[p.id];
            return `<li><a href="#grammar=${p.id}"><b ${la}>${esc(p.title)}</b><span>${t ? translate('{a}/{b} right', { a: t.right, b: t.asked }) : ''} · ${translate('next {when}', { when: r ? dueText(r) : '' })}</span></a></li>`;
          })
          .join('')}</ul>
        <div class="g-done-actions">
          ${left ? `<a class="btn primary block" href="#greview" id="g-more">${t('Review {n} more', { n: left })}</a>` : ''}
          <a class="btn block" href="#grammar">${t('All grammar')}</a>
        </div>
      </section>`;
    app.querySelector('#g-more')?.addEventListener('click', (ev) => {
      ev.preventDefault();
      startGrammarReview();
    });
    return;
  }

  if (gp.stage === 'done') {
    const pct = Math.round((gp.correct / total) * 100);
    app.innerHTML = `${head}
      <section class="card done">
        <p class="eyebrow" ${la}>${esc(gp.point.title)}</p>
        <h1>${pct >= 80 ? t('Great job!') : t('Nice work!')}</h1>
        <div class="score-ring" style="--p:${pct}"><div><b>${gp.correct}/${total}</b></div></div>
        <p>${pct >= 80 ? t('You have this one. Try the next pattern.') : t('Read the note again, then have another go.')}</p>
        <div class="g-done-actions">
          <a class="btn block" href="#grammar=${gp.point.id}">${t('Back to the note')}</a>
          <button class="btn block" id="g-again">${t('Practise again')}</button>
          ${(() => {
            const n = grammar.points[grammar.points.indexOf(gp.point) + 1];
            return n ? `<a class="btn primary block" href="#grammar=${n.id}">${t('Next:')} <span ${la}>${esc(n.title)}</span></a>` : `<a class="btn primary block" href="#grammar">${t('All grammar')}</a>`;
          })()}
        </div>
      </section>`;
    app.querySelector('#g-again')!.addEventListener('click', () => startGrammarPractice(gp!.point.id));
    return;
  }

  const item = gp.items[gp.i];
  const fb = gp.stage === 'feedback';
  let body = '';
  let rightText = '';
  let fullKo = '';

  if (item.type === 'understand' || item.type === 'choose') {
    const koOptions = item.type === 'choose';
    const prompt =
      item.type === 'understand'
        ? `<p class="eyebrow">${t('Understand')}${reviewTag(item.pid)}</p>
           <div class="ko-line"><h2 class="prompt-sentence" ${la}>${esc(item.ko)}</h2>${speakButton(item.ko.replace(/·/g, ','))}</div>
           <p class="g-q">${esc(item.q)}</p>`
        : `<p class="eyebrow">${t('Make · fill the gap')}${reviewTag(item.pid)}</p>
           <h2 class="prompt-sentence" ${la}>${esc(item.ko).replace('___', `<span class="g-gap">${fb ? esc(item.options[item.answer]) : '&nbsp;?&nbsp;'}</span>`)}</h2>
           <p class="context">${esc(item.en)}</p>`;
    body = `${prompt}
      <div class="options ${koOptions ? 'ko-options' : ''}">${item.options
        .map((o, i) => {
          const cls = fb ? (i === item.answer ? 'right' : i === gp!.chosen ? 'wrong' : 'dim') : '';
          return `<button class="option ${cls}" data-gi="${i}" ${fb ? 'disabled' : ''} ${koOptions ? la : ''}><span class="key">${'ABCD'[i]}</span><span>${esc(o)}</span></button>`;
        })
        .join('')}</div>`;
    rightText = item.options[item.answer];
    if (item.type === 'choose') fullKo = item.ko.replace('___', item.options[item.answer]);
  } else {
    const { q, tiles, picked } = item;
    const answerLine = picked.map((ti) => `<button class="g-tile in" data-unpick="${ti}" ${fb ? 'disabled' : ''} ${la}>${esc(tiles[ti])}</button>`).join('');
    body = `<p class="eyebrow">${t('Make · build the sentence')}${reviewTag(item.pid)}</p>
      <h2 class="prompt-en">${esc(q.en)}</h2>
      <div class="g-answer ${fb ? (gp.right ? 'ok' : 'no') : ''}" aria-label="${t('Your sentence')}">${answerLine || `<span class="muted">${t('Tap the tiles in order')}</span>`}</div>
      <div class="g-tiles">${tiles
        .map((t, ti) => (picked.includes(ti) ? `<span class="g-tile ghost" aria-hidden="true">${esc(t)}</span>` : `<button class="g-tile" data-pick="${ti}" ${fb ? 'disabled' : ''} ${la}>${esc(t)}</button>`))
        .join('')}</div>
      ${fb ? '' : `<button class="btn primary block" id="g-check" ${picked.length ? '' : 'disabled'}>${t('Check')}</button>`}`;
    rightText = q.answer.join(' ');
    fullKo = rightText;
  }

  app.innerHTML = `${head}
    <section class="card q-card">
      ${body}
      ${
        fb
          ? `<div class="feedback ${gp.right ? 'ok' : 'no'}">
              <p class="verdict">${gp.right ? icon.check() + ' ' + t('Correct') : icon.close() + ' ' + t('Not quite')}</p>
              ${!gp.right ? `<p class="g-right">${t('Answer:')} <b ${item.type === 'understand' ? '' : la}>${esc(rightText)}</b></p>` : ''}
              ${fullKo ? `<div class="ko-line"><p class="ko" ${la}>${esc(fullKo)}</p>${speakButton(fullKo)}</div>` : ''}
              <p class="g-why">${esc(item.type === 'build' ? item.q.why : item.why)}</p>
            </div>`
          : ''
      }
    </section>
    ${fb ? `<div class="next-bar"><button class="btn primary block" id="g-next">${gp.i + 1 < total ? t('Next') : t('See score')}</button></div>` : ''}`;

  app.querySelectorAll<HTMLButtonElement>('[data-gi]').forEach((b) =>
    b.addEventListener('click', () => {
      const i = Number(b.dataset.gi);
      if (item.type !== 'build') gAnswer(i === item.answer, i);
    }),
  );
  if (item.type === 'build') {
    app.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) =>
      b.addEventListener('click', () => {
        item.picked.push(Number(b.dataset.pick));
        renderGrammarPractice();
      }),
    );
    app.querySelectorAll<HTMLButtonElement>('[data-unpick]').forEach((b) =>
      b.addEventListener('click', () => {
        item.picked = item.picked.filter((x) => x !== Number(b.dataset.unpick));
        renderGrammarPractice();
      }),
    );
    app.querySelector('#g-check')?.addEventListener('click', () => gAnswer(checkOrder(item.picked.map((ti) => item.tiles[ti]), item.q)));
  }
  app.querySelector('#g-next')?.addEventListener('click', gNext);
  if (fb && gp.right && fullKo) speak(fullKo);
}

function renderNotFound() {
  app.innerHTML = `<section class="card done"><p>${t('Page not found.')}</p><a class="btn primary" href="#home">${t('Home')}</a></section>`;
}

// ---------- quiz ----------

interface QuizState {
  queue: { card: CardRef; isNew: boolean; tries: number }[];
  current?: { card: CardRef; isNew: boolean; tries: number };
  question?: Question;
  /** Set when the question uses a conversation example (for words you know well). */
  dialogue?: Dialogue;
  /** Listening question: the sentence is only heard, and shown after answering. */
  listen?: boolean;
  /** Write question: the learner types the Korean word for the English meaning. */
  write?: boolean;
  typed?: string;
  typedResult?: TypedResult;
  hint?: boolean;
  stage: 'intro' | 'ask' | 'feedback' | 'done';
  chosen?: number;
  answered: number;
  correct: number;
  extra: boolean;
}

let quiz: QuizState | null = null;

function startQuiz(extra: boolean) {
  const now = new Date();
  const s = planSession(cards, progress, now);
  let items = [...s.due.map((card) => ({ card, isNew: false, tries: 0 })), ...s.fresh.map((card) => ({ card, isNew: true, tries: 0 }))];
  if (!items.length && extra) {
    // Nothing due: practise the learned words that are due soonest, without waiting.
    items = cards
      .filter((c) => progress.learned[c.entry.id] && progress.cards[c.key])
      .sort((a, b) => +new Date(progress.cards[a.key].due) - +new Date(progress.cards[b.key].due))
      .slice(0, progress.settings.quizSize)
      .map((card) => ({ card, isNew: false, tries: 0 }));
  }
  quiz = { queue: items, stage: 'ask', answered: 0, correct: 0, extra };
  nextQuestion();
}

function nextQuestion() {
  if (!quiz) return;
  const item = quiz.queue.shift();
  if (!item) {
    quiz.stage = 'done';
    return renderQuiz();
  }
  quiz.current = item;
  // Korean → English questions ask for the meaning of the whole sentence; English → Korean asks for the word;
  // listening questions play the sentence without showing it.
  const mode = pickMode(item.isNew, listeningOn(), Math.random, progress.settings.writing !== false);
  quiz.listen = mode === 'listen';
  quiz.write = mode === 'write';
  quiz.typed = undefined;
  quiz.typedResult = undefined;
  quiz.hint = false;
  // Words you already know well are asked inside a real conversation line instead of a basic sentence.
  const dialogues = item.card.sense.dialogues ?? [];
  quiz.dialogue = isMature(item.card.key, progress) && dialogues.length ? dialogues[Math.floor(Math.random() * dialogues.length)] : undefined;
  const examples = item.card.sense.examples;
  const context = quiz.dialogue ? dialogueExample(quiz.dialogue) : examples[Math.floor(Math.random() * examples.length)];
  if ((mode === 'sentence' || mode === 'listen') && !context.en) {
    // No translation of this sentence in the chosen language yet: ask what the word means in it.
    quiz.listen = false;
    quiz.question = buildQuestion(item.card, cards, 'ko-en', Math.random, 4, topics);
    quiz.question.context = context;
  } else if (mode !== 'en-ko' && mode !== 'write') {
    quiz.question = buildSentenceQuestion(item.card, cards, context, Math.random, 4, topics, !!quiz.dialogue);
  } else {
    quiz.question = buildQuestion(item.card, cards, 'en-ko', Math.random, 4, topics);
    if (quiz.dialogue) quiz.question.context = dialogueExample(quiz.dialogue);
  }
  quiz.chosen = undefined;
  quiz.stage = 'ask';
  renderQuiz();
  if (quiz.listen) speak(quiz.question.context.ko);
}

/** Listening questions need a Korean voice and can be switched off in Settings. */
function listeningOn(): boolean {
  return progress.settings.listening !== false && voicesSupported() && courseVoices().length > 0;
}

async function answer(index: number) {
  if (!quiz?.question || !quiz.current || quiz.stage !== 'ask') return;
  const q = quiz.question;
  const right = index === q.answerIndex;
  quiz.chosen = index;
  quiz.stage = 'feedback';
  quiz.answered++;
  if (right) quiz.correct++;
  // Extra practice doesn't change the schedule; real sessions do.
  if (!quiz.extra) await commit(review(progress, q.card.key, right ? Rating.Good : Rating.Again, new Date()));
  // Ask a missed card again later in this session (at most twice).
  if (!right && quiz.current.tries < 2) quiz.queue.push({ ...quiz.current, isNew: false, tries: quiz.current.tries + 1 });
  renderQuiz();
}

/** Write question: grade the typed word. A hint still counts, but the word comes back sooner. */
async function answerTyped(text: string) {
  if (!quiz?.question || !quiz.current || quiz.stage !== 'ask') return;
  const q = quiz.question;
  const result = checkTyped(text, q.card, cards);
  const right = result.verdict !== 'wrong';
  quiz.typed = text;
  quiz.typedResult = result;
  quiz.stage = 'feedback';
  quiz.answered++;
  if (right) quiz.correct++;
  if (!quiz.extra) await commit(review(progress, q.card.key, right ? (quiz.hint ? Rating.Hard : Rating.Good) : Rating.Again, new Date()));
  if (!right && quiz.current.tries < 2) quiz.queue.push({ ...quiz.current, isNew: false, tries: quiz.current.tries + 1 });
  renderQuiz();
}

function renderQuiz() {
  if (!quiz) return;
  const remaining = quiz.queue.length + (quiz.stage === 'done' ? 0 : 1);
  const done = quiz.stage === 'feedback' ? quiz.answered : quiz.answered;
  const totalQ = quiz.answered + remaining - (quiz.stage === 'feedback' ? 1 : 0);
  const head = `<header class="quiz-top">
      <a class="icon-btn" href="#home" aria-label="${t('Close quiz')}">${icon.close()}</a>
      ${bar(done, Math.max(totalQ, 1), t('Quiz progress'))}
      <span class="count">${Math.min(done + (quiz.stage === 'ask' ? 1 : 0), totalQ)}/${totalQ}</span>
    </header>`;

  if (quiz.stage === 'done') {
    const pct = quiz.answered ? Math.round((quiz.correct / quiz.answered) * 100) : 0;
    app.innerHTML = `${head}
      <section class="card done">
        <h1>${quiz.answered ? (pct >= 80 ? t('Great job!') : t('Nice work!')) : t('Nothing to practise')}</h1>
        ${quiz.answered ? `<div class="score-ring" style="--p:${pct}"><div><b>${pct}%</b></div></div><p>${t('{a} of {b} answers correct', { a: quiz.correct, b: quiz.answered })}</p>` : `<p>${t('Mark some words as learned first.')}</p>`}
        <a class="btn primary block" href="#home">${t('Back home')}</a>
      </section>`;
    return;
  }

  const q = quiz.question!;
  const { entry, sense } = q.card;
  const koPrompt = q.direction !== 'en-ko';
  const fb = quiz.stage === 'feedback';
  const prompt = quiz.listen && !fb
    ? `<p class="eyebrow">${quiz.dialogue ? t('Listen · what does this line mean?') : t('Listen · what does this sentence mean?')}</p>
       <div class="listen-box">
         <button class="btn primary listen-play" id="listen-play">${icon.speaker()} ${t('Play')}</button>
         <button class="btn listen-slow" id="listen-slow">${t('Slower')}</button>
       </div>`
    : q.direction === 'sentence'
      ? `<p class="eyebrow">${quiz.dialogue ? t('In conversation · what does this line mean?') : t('What does this sentence mean?')}</p>
       <h2 class="prompt-sentence" ${la}>${highlight(q.context)}</h2>`
      : koPrompt
    ? `<p class="eyebrow">${quiz.dialogue ? t('In conversation · what does it mean here?') : t('What does it mean here?')}</p>
       <h2 class="lemma" ${la}>${esc(entry.lemma)}</h2>
       <p class="context ko" ${la}>${highlight(q.context)}</p>`
    : quiz.write
      ? `<p class="eyebrow">${t('Type the {language} word')}</p>
       <h2 class="prompt-en">${esc(q.prompt)}</h2>
       ${q.context.en ? `<p class="context">${esc(q.context.en)}</p>` : ''}`
    : `<p class="eyebrow">${t('Which {language} word fits?')}</p>
       <h2 class="prompt-en">${esc(q.prompt)}</h2>
       ${q.context.en ? `<p class="context">${esc(q.context.en)}</p>` : ''}`;

  const tr = quiz.typedResult;
  const right = fb && (quiz.write ? tr?.verdict !== 'wrong' : quiz.chosen === q.answerIndex);
  const answerArea = quiz.write
    ? `<form class="write-form" id="write-form" autocomplete="off">
        <input class="write-input ${fb ? (right ? 'ok' : 'no') : ''}" id="write-input" ${la} type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="${course.typePlaceholder}" aria-label="${t('{language} word', { language: courseName() })}" value="${esc(quiz.typed ?? '')}" ${fb ? 'disabled' : ''}>
        ${quiz.hint ? `<p class="write-hint" ${la} aria-label="${t('Hint')}">${esc(typedHint(entry.lemma))}</p>` : ''}
        ${fb ? '' : `<div class="write-actions">
            ${quiz.hint ? '' : `<button type="button" class="btn" id="write-hint">${t('Hint')}</button>`}
            <button type="button" class="btn" id="write-skip">${t("I don't know")}</button>
            <button type="submit" class="btn primary">${t('Check')}</button>
          </div>`}
      </form>`
    : `<div class="options ${koPrompt ? '' : 'ko-options'}">${q.options
        .map((o, i) => {
          const cls = fb ? (i === q.answerIndex ? 'right' : i === quiz!.chosen ? 'wrong' : 'dim') : '';
          return `<button class="option ${cls}" data-i="${i}" ${fb ? 'disabled' : ''} ${koPrompt ? '' : la}><span class="key">${'ABCD'[i]}</span><span>${esc(o)}</span></button>`;
        })
        .join('')}</div>`;
  const alsoNote = tr?.verdict === 'also' ? `<p class="g-right">${t('{a} also means this. The word here was {b}.', { a: `<span ${la}>${esc(tr.lemma)}</span>`, b: `<b ${la}>${esc(entry.lemma)}</b>` })}</p>` : '';
  const missNote = fb && quiz.write && !right ? `<p class="g-right">${t('Answer:')} <b ${la}>${esc(entry.lemma)}</b></p>` : '';
  app.innerHTML = `${head}
    <section class="card q-card">
      ${prompt}
      ${answerArea}
      ${
        fb
          ? `<div class="feedback ${right ? 'ok' : 'no'}">
              <p class="verdict">${right ? icon.check() + ' ' + t('Correct') : icon.close() + ' ' + t('Not quite')}</p>
              ${alsoNote}${missNote}
              ${wordHeader(entry, false)}
              <p class="gloss">${esc(glossText(sense.gloss))}</p>
              ${quiz.dialogue ? `<ul class="dialogues">${dialogueHtml(quiz.dialogue)}</ul>` : `<ul class="examples">${exampleHtml(q.context)}</ul>`}
              ${entry.senses.length > 1 ? `<a class="more-link" href="#word=${entry.id}">${esc(t('All {n} meanings of {w} →', { n: entry.senses.length, w: entry.lemma }))}</a>` : ''}
            </div>`
          : ''
      }
    </section>
    ${fb ? `<div class="next-bar"><button class="btn primary block" id="next">${t('Next')}</button></div>` : ''}`;

  app.querySelectorAll<HTMLButtonElement>('.option').forEach((b) => b.addEventListener('click', () => answer(Number(b.dataset.i))));
  app.querySelector('#next')?.addEventListener('click', nextQuestion);
  const input = app.querySelector<HTMLInputElement>('#write-input');
  app.querySelector('#write-form')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (input?.value.trim()) answerTyped(input.value);
    else input?.focus();
  });
  app.querySelector('#write-skip')?.addEventListener('click', () => answerTyped(''));
  app.querySelector('#write-hint')?.addEventListener('click', () => {
    if (!quiz) return;
    quiz.typed = input?.value ?? '';
    quiz.hint = true;
    renderQuiz();
  });
  if (!fb && input) {
    input.addEventListener('input', () => {
      if (quiz) quiz.typed = input.value;
    });
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }
  app.querySelector('#listen-play')?.addEventListener('click', () => speak(q.context.ko));
  app.querySelector('#listen-slow')?.addEventListener('click', () => speakText(q.context.ko, { ...progress.settings, rate: 0.6 }));
  if (fb && !koPrompt && right) speak(entry.lemma);
}

// ---------- listening test and writing practice ----------

/** The listening test only asks you to pick; writing practice only asks you to type. */
type TestMode = 'listen' | 'write';

interface ListenTest {
  mode: TestMode;
  items: ListenItem[];
  i: number;
  /** Option picked; for typed questions, the answer index when right and -2 when not. */
  chosen?: number;
  typed?: string;
  verdict?: 'right' | 'sound' | 'close' | 'wrong';
  /** For spell: another word with the same meaning that was accepted. */
  also?: string;
  /** For a typed sentence: which syllables were heard right. */
  phrase?: PhraseResult;
  score: number;
  done: boolean;
}

let lt: ListenTest | null = null;

const TEST_PROMPT: Record<ListenItem['kind'], string> = {
  word: tk('Listen · Which word did you hear?'),
  sentence: tk('Listen · What does the sentence mean?'),
  dialogue: tk('Listen · Two people talk. What did the second one mean?'),
  spell: tk('Type the {language} word'),
  dictation: tk('Listen · Type the word you hear.'),
  phrase: tk('Listen · Type the sentence you hear.'),
};

const TEST_INFO: Record<TestMode, { title: string; sub: string; hash: string }> = {
  listen: { title: tk('Listening test'), sub: tk('10 questions by ear: pick the word, the sentence meaning or the reply in a short conversation.'), hash: '#listen' },
  write: { title: tk('Writing practice'), sub: tk('10 questions typed in {language}: words from their meaning, then words and short sentences you hear. Needs a {language} keyboard.'), hash: '#write' },
};

const testRecord = (mode: TestMode) => (mode === 'write' ? progress.writeTest : progress.listenTest);
const testScope = (mode: TestMode) => (mode === 'write' ? progress.settings.writeScope : progress.settings.listenScope);
const hasKoreanVoice = () => voicesSupported() && courseVoices().length > 0;

/** The current unit: the first one with words not yet learned. */
function currentUnitId(): number {
  const unit = levels.units.find((u) => vocab.entries.some((e) => e.unit === u.id && !isChecked(e, progress)));
  return unit?.id ?? levels.units[levels.units.length - 1].id;
}

/** Choices for what a test covers. `learned` needs 20 learned words. */
function listenScopes(): { id: string; title: string; sub: string; ok: boolean }[] {
  const learnedWords = Object.keys(progress.learned).length;
  const hi = currentUnitId();
  const lo = Math.max(levels.units[0].id, hi - 2);
  return [
    { id: 'learned', title: t('My learned words'), sub: learnedWords >= 20 ? t('{n} words', { n: learnedWords }) : t('Learn {n} more words first', { n: 20 - learnedWords }), ok: learnedWords >= 20 },
    { id: 'unit', title: t('Where I am now'), sub: lo === hi ? t('Unit {n}', { n: hi }) : t('Units {a}–{b}', { a: lo, b: hi }), ok: true },
    ...levels.tiers
      .filter((t) => vocab.entries.some((e) => e.tier === t.id))
      .map((t) => ({ id: `tier:${t.id}`, title: translate('{x} level', { x: t.name }), sub: translate('Any of its {n} words', { n: vocab.entries.filter((e) => e.tier === t.id).length }), ok: true })),
  ];
}

/** Words to test for the chosen scope. With fewer than 20 learned words, "learned" falls back to the current unit. */
function listenSource(scope = 'learned'): CardRef[] {
  if (scope.startsWith('tier:')) {
    const tier = scope.slice(5);
    const list = cards.filter((c) => c.entry.tier === tier);
    if (list.length) return list;
  }
  const learned = cards.filter((c) => progress.learned[c.entry.id]);
  if (scope === 'learned' && new Set(learned.map((c) => c.entry.id)).size >= 20) return learned;
  const hi = currentUnitId();
  return cards.filter((c) => c.entry.unit <= hi && c.entry.unit >= hi - 2);
}

function renderListenSetup(mode: TestMode = 'listen') {
  const info = TEST_INFO[mode];
  const scopes = listenScopes();
  const chosen = scopes.find((s) => s.id === testScope(mode) && s.ok) ?? scopes.find((s) => s.ok)!;
  const rec = testRecord(mode);
  const lastLine = rec ? t('Last score {a}/{n}, best {b}/{n}.', { a: rec.last, b: rec.best, n: rec.of }) : '';
  const noVoice =
    mode === 'write' && !hasKoreanVoice()
      ? `<p class="callout">${t('No {language} voice on this device, so every question will be a word from its meaning. Add a {language} voice to hear words and sentences too.')}</p>`
      : '';
  app.innerHTML = `
    <div class="sub-top"><a class="back-link" href="#home">${icon.back()} ${t('Home')}</a></div>
    <header class="page-head"><div><h1>${t(info.title)}</h1><p class="sub">${t(info.sub)} ${lastLine}</p></div></header>
    ${noVoice}

    <p class="section-label">${t('Words to test')}</p>
    <div class="group" role="radiogroup" aria-label="${t('Words to test')}">${scopes
      .map(
        (s) => `<button class="row-item scope${s.ok ? '' : ' off'}" role="radio" aria-checked="${s.id === chosen.id}" data-scope="${s.id}" ${s.ok ? '' : 'disabled'}>
          <span class="radio-dot"></span><span class="row-text"><b>${esc(s.title)}</b><span>${esc(s.sub)}</span></span>
        </button>`,
      )
      .join('')}</div>

    <a class="btn primary block lt-start" href="${info.hash}=go">${mode === 'write' ? t('Start practice') : t('Start test')}</a>`;
  app.querySelectorAll<HTMLButtonElement>('[data-scope]').forEach((b) =>
    b.addEventListener('click', async () => {
      const key = mode === 'write' ? 'writeScope' : 'listenScope';
      await commit({ ...progress, settings: { ...progress.settings, [key]: b.dataset.scope } });
      renderListenSetup(mode);
    }),
  );
}

function startListenTest(mode: TestMode = 'listen') {
  const voice = hasKoreanVoice();
  if (mode === 'listen' && !voice) {
    app.innerHTML = `<section class="card done">
        <h1>${t('Listening test')}</h1>
        <p>${t("This test needs a {language} voice on this device. On iPhone, add one in Settings → Accessibility → Spoken Content → Voices → {language}, then choose it under Voice in this app's Settings.")}</p>
        <a class="btn primary block" href="#settings">${t('Open Settings')}</a>
      </section>`;
    return;
  }
  const plan = mode === 'listen' ? TEST_PLAN : voice ? WRITE_PLAN : SPELL_PLAN;
  lt = { mode, items: buildListenTest(listenSource(testScope(mode)), cards, Math.random, topics, plan), i: 0, score: 0, done: false };
  renderListenTest();
  playListen();
}

function playListen(rate?: number) {
  const item = lt?.items[lt.i];
  if (item?.audio.length) speakLines(item.audio, rate ? { ...progress.settings, rate } : progress.settings);
}

async function answerListen(index: number) {
  if (!lt || lt.chosen !== undefined) return;
  lt.chosen = index;
  if (index === lt.items[lt.i].answerIndex) lt.score++;
  renderListenTest();
  await commit(logPractice(progress, new Date()));
}

async function answerDictation(text: string) {
  if (!lt || lt.chosen !== undefined) return;
  const item = lt.items[lt.i];
  lt.typed = text;
  if (item.kind === 'phrase') {
    lt.phrase = checkPhrase(text, item.target ?? '', item.rom);
    lt.verdict = lt.phrase.verdict;
  } else if (item.kind === 'spell') {
    const r = checkTyped(text, item.card, cards);
    lt.verdict = r.verdict === 'wrong' ? 'wrong' : 'right';
    lt.also = r.verdict === 'also' ? r.lemma : undefined;
  } else lt.verdict = checkDictation(text, item.card.entry.lemma, course.id === 'zh' ? item.card.entry.rom : item.card.entry.pron);
  lt.chosen = lt.verdict === 'right' ? item.answerIndex : -2;
  if (lt.verdict === 'right') lt.score++;
  renderListenTest();
  // After a spelling question, say the word so it is heard with its spelling.
  if (item.kind === 'spell') speak(item.card.entry.lemma);
  await commit(logPractice(progress, new Date()));
}

async function nextListen() {
  if (!lt) return;
  lt.i++;
  lt.chosen = undefined;
  lt.typed = undefined;
  lt.verdict = undefined;
  lt.also = undefined;
  lt.phrase = undefined;
  if (lt.i >= lt.items.length) {
    lt.done = true;
    const prev = testRecord(lt.mode);
    const of = lt.items.length;
    const rec = { best: Math.max(prev?.of === of ? prev.best : 0, lt.score), last: lt.score, of, taken: (prev?.taken ?? 0) + 1, at: new Date().toISOString() };
    await commit(lt.mode === 'write' ? { ...progress, writeTest: rec } : { ...progress, listenTest: rec });
    return renderListenTest();
  }
  renderListenTest();
  playListen();
}

function renderListenTest() {
  if (!lt) return;
  const info = TEST_INFO[lt.mode];
  const total = lt.items.length;
  const fb = lt.chosen !== undefined;
  const head = `<header class="quiz-top">
      <a class="icon-btn" href="#home" aria-label="${t('Close test')}">${icon.close()}</a>
      ${bar(lt.i + (fb || lt.done ? 1 : 0), Math.max(total, 1), t('Test progress'))}
      <span class="count">${Math.min(lt.i + 1, total)}/${total}</span>
    </header>`;

  if (lt.done || !total) {
    const pct = total ? Math.round((lt.score / total) * 100) : 0;
    const w = lt.mode === 'write';
    app.innerHTML = `${head}
      <section class="card done">
        <h1>${!total ? t('Not enough words yet') : pct >= 80 ? (w ? t('Great writing!') : t('Great listening!')) : pct >= 50 ? t('Good effort!') : w ? t('Keep writing!') : t('Keep listening!')}</h1>
        ${total ? `<div class="score-ring" style="--p:${pct}"><div><b>${lt.score}/${total}</b></div></div><p>${t('Best so far: {b}/{n}', { b: testRecord(lt.mode)?.best ?? lt.score, n: total })}</p>` : `<p>${t('Learn a few more words first.')}</p>`}
        <div class="g-done-actions">
          <button class="btn primary block" id="lt-again">${w ? t('Practise again') : t('Take another test')}</button>
          <a class="btn block" href="${info.hash}">${t("Change what's tested")}</a>
          <a class="btn block" href="#home">${t('Back home')}</a>
        </div>
      </section>`;
    const mode = lt.mode;
    app.querySelector('#lt-again')?.addEventListener('click', () => startListenTest(mode));
    return;
  }

  const item = lt.items[lt.i];
  const ko = item.kind === 'word';
  const typedQ = item.kind === 'spell' || item.kind === 'dictation' || item.kind === 'phrase';
  const ph = item.kind === 'phrase' ? lt.phrase : undefined;
  const right = fb && lt.chosen === item.answerIndex;
  const verdict = !typedQ
    ? right
      ? `${icon.check()} ${t('Correct')}`
      : `${icon.close()} ${t('Not quite')}`
    : lt.verdict === 'right'
      ? lt.also
        ? `${icon.check()} ${t('Correct: {a} means the same. This one was {b}', { a: `<span ${la}>${esc(lt.also)}</span>`, b: `<span ${la}>${esc(item.card.entry.lemma)}</span>` })}`
        : `${icon.check()} ${t('Correct')}`
      : lt.verdict === 'sound'
        ? ph
          ? `${icon.close()} ${t('Sounds right, but some spellings differ')}`
          : `${icon.close()} ${t("Sounds right, but it's spelled {w}", { w: `<span ${la}>${esc(item.card.entry.lemma)}</span>` })}`
        : lt.verdict === 'close'
          ? `${icon.close()} ${t('Nearly: {a} of {b} syllables right', { a: ph?.right ?? 0, b: ph?.of ?? 0 })}`
          : ph && lt.typed
            ? `${icon.close()} ${t('Not quite: {a} of {b} syllables right', { a: ph.right, b: ph.of })}`
            : `${icon.close()} ${t('Not quite')}`;
  // For a typed sentence, the sentence with the missed syllables marked.
  const marked =
    ph && lt.verdict !== 'right'
      ? `<p class="ko lt-marked" ${la}>${ph.marks.map((m) => (m.ok ? esc(m.ch) : `<mark>${esc(m.ch)}</mark>`)).join('')}</p>
         <p class="lt-yours">${t('You typed:')} <span ${la}>${lt.typed ? esc(lt.typed) : t('(nothing)')}</span></p>`
      : '';
  const answerArea = typedQ
    ? `<form class="write-form" id="lt-form" autocomplete="off">
        <input class="write-input${fb ? (right ? ' ok' : ' no') : ''}" id="lt-input" ${la} placeholder="${course.typePlaceholder}" value="${esc(lt.typed ?? '')}" ${fb ? 'disabled' : ''} autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" />
        ${fb ? '' : `<div class="write-actions"><button type="button" class="btn" id="lt-skip">${t("I don't know")}</button><button class="btn primary" type="submit">${t('Check')}</button></div>`}
      </form>`
    : `<div class="options ${ko ? 'ko-options' : ''}">${item.options
        .map((o, i) => {
          const cls = fb ? (i === item.answerIndex ? 'right' : i === lt!.chosen ? 'wrong' : 'dim') : '';
          return `<button class="option ${cls}" data-li="${i}" ${fb ? 'disabled' : ''} ${ko ? la : ''}><span class="key">${'ABCD'[i]}</span><span>${esc(o)}</span></button>`;
        })
        .join('')}</div>`;
  const prompt = item.clue
    ? `<h2 class="prompt-en">${esc(item.clue.gloss)}</h2>${item.clue.en ? `<p class="context">${esc(item.clue.en)}</p>` : ''}`
    : `<div class="listen-box">
        <button class="btn primary listen-play" id="lt-play">${icon.speaker()} ${fb ? t('Play again') : t('Play')}</button>
        <button class="btn listen-slow" id="lt-slow">${t('Slower')}</button>
      </div>`;
  app.innerHTML = `${head}
    <section class="card q-card">
      <p class="eyebrow">${esc(t(TEST_PROMPT[item.kind]))}</p>
      ${prompt}
      ${answerArea}
      ${
        fb
          ? `<div class="feedback ${right ? 'ok' : 'no'}">
              <p class="verdict">${verdict}</p>
              ${marked}
              <ul class="lt-reveal">${item.reveal
                .map((l) => `<li><div class="ko-line"><p class="ko" ${la}>${item.kind === 'dialogue' ? `<b>${l.s}</b> ` : ''}${esc(l.ko)}</p>${speakButton(l.ko)}</div>${transl(l.en)}</li>`)
                .join('')}</ul>
              <a class="more-link" href="#word=${item.card.entry.id}">${esc(t('{w}: all examples →', { w: item.card.entry.lemma }))}</a>
            </div>`
          : ''
      }
    </section>
    ${fb ? `<div class="next-bar"><button class="btn primary block" id="lt-next">${lt.i + 1 < total ? t('Next') : t('See score')}</button></div>` : ''}`;

  app.querySelectorAll<HTMLButtonElement>('[data-li]').forEach((b) => b.addEventListener('click', () => answerListen(Number(b.dataset.li))));
  app.querySelector('#lt-form')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    answerDictation(app.querySelector<HTMLInputElement>('#lt-input')!.value);
  });
  app.querySelector('#lt-skip')?.addEventListener('click', () => answerDictation(''));
  app.querySelector('#lt-play')?.addEventListener('click', () => playListen());
  app.querySelector('#lt-slow')?.addEventListener('click', () => playListen(0.6));
  app.querySelector('#lt-next')?.addEventListener('click', nextListen);
  if (item.kind === 'spell' && !fb) app.querySelector<HTMLInputElement>('#lt-input')?.focus();
}

// ---------- conversations (listen only) ----------

interface TalkSession {
  list: { entry: Entry; sense: number; d: Dialogue }[];
  i: number;
  show: boolean;
  /** Only conversations of learned words; false when there are none yet and a sample is used. */
  learned: boolean;
}

let talks: TalkSession | null = null;

function startTalks() {
  const all = (only: (e: Entry) => boolean) =>
    vocab.entries.filter(only).flatMap((entry) => entry.senses.flatMap((s, si) => (s.dialogues ?? []).map((d) => ({ entry, sense: si, d }))));
  let list = all((e) => !!progress.learned[e.id]);
  const learned = list.length > 0;
  // Nothing learned yet: a sample from the first units, so there is something to hear.
  if (!learned) list = all((e) => e.unit <= 3);
  talks = { list: shuffle(list), i: 0, show: false, learned };
  renderTalks();
  playCurrentTalk();
}

function playCurrentTalk(rate?: number) {
  const t = talks?.list[talks.i];
  if (t) playTalk(t.d, app.querySelector('.talk-card .dialogue'), rate);
}

function renderTalks() {
  if (!talks) return;
  const t = talks.list[talks.i];
  if (!t) {
    app.innerHTML = `<section class="card done"><h1>${translate('No conversations yet')}</h1><p>${translate('Mark some words as learned to hear their conversations here.')}</p><a class="btn primary block" href="#words">${translate('Choose words')}</a></section>`;
    return;
  }
  talkRegistry.clear();
  const placeholder = t.d.lines
    .map((l) => `<div class="line"><span class="who who-${l.s}">${l.s}</span><div><p class="talk-hidden" aria-label="${translate('Hidden line')}">${'·'.repeat(Math.min(12, Math.max(4, Math.round(l.ko.length / 2))))}</p></div></div>`)
    .join('');
  app.innerHTML = `
    <header class="quiz-top">
      <a class="icon-btn" href="#home" aria-label="${translate('Close')}">${icon.close()}</a>
      ${bar(talks.i + 1, talks.list.length, translate('Conversations heard'))}
      <span class="count">${talks.i + 1}/${talks.list.length}</span>
    </header>
    <section class="card q-card talk-card">
      <p class="eyebrow">${talks.learned ? translate('Listen · a conversation from your words') : translate('Listen · sample conversation (learn words to hear yours)')}</p>
      <div class="listen-box">
        <button class="btn primary listen-play" id="talk-play">${icon.speaker()} ${translate('Play')}</button>
        <button class="btn listen-slow" id="talk-slow">${translate('Slower')}</button>
      </div>
      ${
        talks.show
          ? `<ul class="dialogues">${dialogueHtml(t.d)}</ul>
             <a class="more-link" href="#word=${t.entry.id}"><span ${la}>${esc(t.entry.lemma)}</span>: ${esc(glossText(t.entry.senses[t.sense].gloss))} →</a>`
          : `<ul class="dialogues"><li class="dialogue">${placeholder}</li></ul>`
      }
    </section>
    <div class="next-bar talk-bar">
      <button class="btn block" id="talk-show">${talks.show ? translate('Hide text') : translate('Show text')}</button>
      <button class="btn primary block" id="talk-next">${translate('Next')}</button>
    </div>`;
  app.querySelector('#talk-play')!.addEventListener('click', () => playCurrentTalk());
  app.querySelector('#talk-slow')!.addEventListener('click', () => playCurrentTalk(0.6));
  app.querySelector('#talk-show')!.addEventListener('click', () => {
    if (!talks) return;
    talks.show = !talks.show;
    renderTalks();
  });
  app.querySelector('#talk-next')!.addEventListener('click', () => {
    if (!talks) return;
    talks.i = (talks.i + 1) % talks.list.length;
    talks.show = false;
    renderTalks();
    playCurrentTalk();
  });
}

// ---------- native-speaker review ----------

interface ReviewState {
  /** Entry being checked, or none for the start page. */
  id?: string;
  flagged: Set<string>;
  note: string;
  /** Skipped in this visit only. */
  skipped: Set<string>;
}

let rv: ReviewState = { flagged: new Set(), note: '', skipped: new Set() };

function reviewsDone(): Reviews {
  return (progress.reviews ?? {}) as Reviews;
}

function renderReviewStart() {
  const done = reviewsDone();
  const ok = Object.values(done).filter((v) => v.ok).length;
  const bad = Object.keys(done).length - ok;
  const approved = vocab.entries.filter((e) => e.review === 'approved').length;
  app.innerHTML = `
    <header class="sub-top"><a class="back-link" href="#settings">${icon.back()} ${t('Settings')}</a></header>
    <header class="page-head"><div><h1>${t('Review sentences')}</h1><p class="sub">${t('For a {language} speaker · {a}/{b} words checked so far', { a: approved, b: vocab.entries.length })}</p></div></header>
    <section class="card">
      <p>이 앱의 예문은 아직 원어민 검토를 받지 않았어요. 단어마다 예문과 대화가 자연스러운지 봐 주세요.</p>
      <p class="muted">${t("These sentences haven't been checked by a native speaker yet. For each word, tap <b>All natural</b>, or tap any sentence that sounds wrong (grammar, word choice, politeness, or the English meaning), add a note if you like, and save. When you've done some, export the file and send it back.")}</p>
      <p class="rv-count">${t('This phone: <b>{a}</b> natural · <b>{b}</b> with problems', { a: ok, b: bad })}</p>
      <div class="g-done-actions">
        <a class="btn primary block" href="#review=next">${Object.keys(done).length ? t('Continue') : t('Start')}</a>
        ${Object.keys(done).length ? `<button class="btn block" id="rv-export">${t('Export review file')}</button>` : ''}
      </div>
    </section>`;
  app.querySelector('#rv-export')?.addEventListener('click', () => {
    const data = exportReview(vocab.entries, reviewsDone(), new Date());
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `korean-review-${new Date().toISOString().slice(0, 10)}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
}

function startReview(arg?: string) {
  if (!arg) return renderReviewStart();
  const e = nextToReview(vocab.entries, reviewsDone(), rv.skipped);
  if (!e) {
    app.innerHTML = `<section class="card done"><h1>${t('All done')}</h1><p>${t('Every word on this phone has been checked. Export the file from the start page.')}</p><a class="btn primary block" href="#review">${t('Back')}</a></section>`;
    return;
  }
  rv = { ...rv, id: e.id, flagged: new Set(), note: '' };
  renderReviewEntry();
}

function renderReviewEntry() {
  const e = vocab.entries.find((x) => x.id === rv.id);
  if (!e) return renderReviewStart();
  const sentences = reviewSentences(e);
  const left = vocab.entries.filter((x) => x.review !== 'approved' && !reviewsDone()[x.id]).length;
  app.innerHTML = `
    <header class="quiz-top">
      <a class="icon-btn" href="#review" aria-label="${t('Stop reviewing')}">${icon.close()}</a>
      <span class="rv-left">${t('{n} words left', { n: left })}</span>
    </header>
    <section class="card">
      <p class="eyebrow">${t('Unit {n}', { n: e.unit })} · ${t('tap a sentence that sounds wrong')}</p>
      ${wordHeader(e, false)}
      <p class="meta">${esc(e.rom)} · ${esc(e.senses.map((s) => glossText(s.gloss)).join(' / '))}</p>
      <ul class="rv-list">${sentences
        .map(
          (s) => `<li><button class="rv-item ${rv.flagged.has(s.key) ? 'bad' : ''}" data-rv="${esc(s.key)}" aria-pressed="${rv.flagged.has(s.key)}">
            <span class="ko" ${la}>${esc(s.ko)}</span><span class="en">${esc(s.en)}</span>
          </button></li>`,
        )
        .join('')}</ul>
      <label class="rv-note">${t('Note (optional)')} · 메모<textarea id="rv-note" rows="2" placeholder="${t('e.g.')} 더 자연스러운 표현: …">${esc(rv.note)}</textarea></label>
    </section>
    <div class="next-bar talk-bar">
      <button class="btn block" id="rv-skip">${t('Skip')}</button>
      <button class="btn primary block" id="rv-save">${rv.flagged.size ? tn(rv.flagged.size, 'Save {n} problem', 'Save {n} problems') : t('All natural')}</button>
    </div>`;
  app.querySelectorAll<HTMLButtonElement>('[data-rv]').forEach((b) =>
    b.addEventListener('click', () => {
      const k = b.dataset.rv!;
      if (rv.flagged.has(k)) rv.flagged.delete(k);
      else rv.flagged.add(k);
      rv.note = app.querySelector<HTMLTextAreaElement>('#rv-note')!.value;
      const y = window.scrollY;
      renderReviewEntry();
      window.scrollTo(0, y);
    }),
  );
  app.querySelector('#rv-skip')!.addEventListener('click', () => {
    rv.skipped.add(e.id);
    window.scrollTo(0, 0);
    startReview('next');
  });
  app.querySelector('#rv-save')!.addEventListener('click', async () => {
    const note = app.querySelector<HTMLTextAreaElement>('#rv-note')!.value.trim();
    const verdict = { ok: rv.flagged.size === 0 && !note, flagged: [...rv.flagged], ...(note ? { note } : {}), at: new Date().toISOString() };
    await commit({ ...progress, reviews: { ...(progress.reviews ?? {}), [e.id]: verdict } });
    window.scrollTo(0, 0);
    startReview('next');
  });
}

// ---------- router ----------

/** The test page a word or grammar note was opened from (kept so Back resumes it), and where it was scrolled. */
let testHash: string | null = null;
let testScroll = 0;
let lastHash = '';

function route(resetScroll = true) {
  const hash = location.hash.slice(1) || 'home';
  const [name, arg] = hash.split('=');
  document.querySelectorAll<HTMLAnchorElement>('#tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === name || (name === 'word' && a.dataset.tab === 'words') || ((name === 'gpractice' || name === 'greview') && a.dataset.tab === 'grammar') || (name === 'review' && a.dataset.tab === 'settings')));
  document.body.classList.toggle('in-quiz', name === 'quiz' || name === 'gpractice' || name === 'greview' || name === 'listen' || name === 'write' || name === 'talks' || (name === 'review' && !!arg));
  // Leaving a page stops a conversation that is still playing, and forgets its play buttons.
  stopSpeaking();
  talkRegistry.clear();
  // Looking up a word or grammar note from a test keeps the test, so Back returns to the same question.
  const peek = name === 'word' || name === 'grammar';
  if (peek && testHash && testHash === lastHash) testScroll = window.scrollY;
  if (!peek) {
    if (name !== 'talks') talks = null;
    if (name !== 'quiz') quiz = null;
    if (name !== 'gpractice' && name !== 'greview') gp = null;
    if (name !== 'listen' && name !== 'write') lt = null;
  }
  const isTest = name === 'quiz' || name === 'gpractice' || name === 'greview' || name === 'talks' || ((name === 'listen' || name === 'write') && arg === 'go');
  testHash = isTest ? location.hash : peek ? testHash : null;
  lastHash = location.hash;
  const resume =
    (name === 'quiz' && quiz && quiz.stage !== 'done') ||
    (name === 'gpractice' && gp && !gp.review && gp.point.id === arg && gp.stage !== 'done') ||
    (name === 'greview' && gp && gp.review && gp.stage !== 'done') ||
    ((name === 'listen' || name === 'write') && arg === 'go' && lt && lt.mode === name && !lt.done) ||
    (name === 'talks' && talks);
  if (resume) {
    if (name === 'quiz') renderQuiz();
    else if (name === 'listen' || name === 'write') renderListenTest();
    else if (name === 'talks') renderTalks();
    else renderGrammarPractice();
    window.scrollTo(0, testScroll);
    return;
  }
  if (resetScroll) window.scrollTo(0, 0);
  switch (name) {
    case 'home': return renderHome();
    case 'word': return renderWord(arg);
    case 'words': return renderWords(arg ? Number(arg) : undefined);
    case 'read': return renderReader();
    case 'grammar': return arg ? renderGrammarPoint(arg) : renderGrammarList();
    case 'gpractice': return startGrammarPractice(arg);
    case 'greview': return startGrammarReview();
    case 'settings': return renderSettings();
    case 'quiz': return startQuiz(arg === 'extra');
    case 'listen': return arg === 'go' ? startListenTest('listen') : renderListenSetup('listen');
    case 'write': return arg === 'go' ? startListenTest('write') : renderListenSetup('write');
    case 'talks': return startTalks();
    case 'review': return startReview(arg);
    default: return renderNotFound();
  }
}

document.addEventListener('click', async (ev) => {
  const check = (ev.target as HTMLElement).closest<HTMLElement>('[data-check]');
  if (check) {
    ev.preventDefault();
    const id = check.dataset.check!;
    await commit(setLearned(progress, id, !progress.learned[id], new Date()));
    const y = window.scrollY;
    route(false);
    window.scrollTo(0, y);
    return;
  }
  const talk = (ev.target as HTMLElement).closest<HTMLElement>('[data-talk]');
  if (talk) {
    ev.preventDefault();
    const d = talkRegistry.get(talk.dataset.talk!);
    if (d) playTalk(d, talk.closest('.dialogue'));
    return;
  }
  const btn = (ev.target as HTMLElement).closest<HTMLElement>('[data-say]');
  if (btn) {
    ev.preventDefault();
    speak(btn.dataset.say!);
  }
});

// ---------- language ----------

/**
 * Languages offered on the first-launch picker and in Settings. A language is added here once
 * stage 1 of it is complete (app text, every meaning and note, unit titles, grammar). Until then
 * it can be tried by opening the app with #lang=zh.
 */
const OFFERED: Lang[] = ['en', 'zh'];
const LANG_NAME: Record<Lang, string> = { en: 'English', zh: '简体中文' };

async function chooseLang(l: Lang) {
  await commit({ ...progress, settings: { ...progress.settings, lang: l } });
  // The word data is loaded in the chosen language, so start again.
  location.hash = '#home';
  location.reload();
}

/**
 * Courses offered on the first-launch picker and in Settings. Chinese is added once every HSK 1
 * word is in; until then it can be opened with #course=zh (and #course=ko goes back).
 */
const OFFERED_COURSES: CourseId[] = ['ko', 'zh'];

function chooseCourse(c: CourseId) {
  try {
    localStorage.setItem(COURSE_KEY, c);
  } catch {
    /* storage blocked */
  }
  location.hash = '#home';
  location.reload();
}

/** Settings: which language you are learning, and pinyin under sentences in Chinese. */
function courseRowHtml(): string {
  const list = OFFERED_COURSES.includes(course.id) ? OFFERED_COURSES : [...OFFERED_COURSES, course.id];
  const pinyin =
    course.id === 'zh'
      ? `<div class="row-stack">
      <div class="row-text"><b>${t('Pinyin under sentences')}</b><span>${t('Shows how each example sentence is read.')}</span></div>
      <div class="segmented" role="radiogroup" aria-label="${t('Pinyin under sentences')}">${[true, false]
        .map((on) => `<button role="radio" aria-checked="${(progress.settings.pinyin !== false) === on}" data-pinyin="${on}">${on ? t('Show') : t('Hide')}</button>`)
        .join('')}</div>
    </div>`
      : '';
  if (list.length < 2 && !pinyin) return '';
  return `<p class="section-label">${lang() === 'zh' ? '学习 · Learning' : 'Learning · 学习'}</p>
    <div class="group">${
      list.length > 1
        ? `<div class="row-stack">
      <div class="row-text"><b>${t('Language you are learning')}</b><span>${t('Each language keeps its own progress.')}</span></div>
      <div class="segmented" role="radiogroup" aria-label="${t('Language you are learning')}">${list
        .map((c) => `<button role="radio" aria-checked="${course.id === c}" data-course="${c}" lang="${COURSES[c].speechLang}">${COURSES[c].nativeName}</button>`)
        .join('')}</div>
    </div>`
        : ''
    }${pinyin}</div>`;
}

/** First launch, after the meaning language: which language to learn. */
function renderCoursePicker() {
  document.body.classList.add('in-quiz');
  app.innerHTML = `
    <section class="card lang-pick">
      <h1>${t('What do you want to learn?')}</h1>
      <div class="lang-options">${OFFERED_COURSES.map(
        (c) => `<button class="btn block${c === 'ko' ? ' primary' : ''}" data-pick-course="${c}" lang="${COURSES[c].speechLang}">${COURSES[c].nativeName}</button>`,
      ).join('')}</div>
      <p class="muted">${t('You can change this later in Settings')}</p>
    </section>`;
  app.querySelectorAll<HTMLButtonElement>('[data-pick-course]').forEach((b) =>
    b.addEventListener('click', () => {
      document.body.classList.remove('in-quiz');
      chooseCourse(b.dataset.pickCourse as CourseId);
    }),
  );
}

/** Settings row, shown once there is a choice (or when a language is being tried). */
function langRowHtml(): string {
  const offered = OFFERED;
  const langs = offered.includes(lang()) ? offered : [...offered, lang()];
  if (langs.length < 2) return '';
  return `<p class="section-label">${lang() === 'zh' ? '语言 · Language' : 'Language · 语言'}</p>
    <div class="group"><div class="row-stack">
      <div class="row-text"><b>${t('Meanings and app text in')}</b><span>${t('{language} is always shown. This is the language for meanings, notes and buttons.')}</span></div>
      <div class="segmented" role="radiogroup" aria-label="${t('Language')}">${langs
        .map((l) => `<button role="radio" aria-checked="${lang() === l}" data-lang="${l}">${LANG_NAME[l]}</button>`)
        .join('')}</div>
    </div></div>`;
}

/** First launch: choose the language before anything else. */
function renderLangPicker() {
  document.body.classList.add('in-quiz');
  app.innerHTML = `
    <section class="card lang-pick">
      <h1>${OFFERED_COURSES.map((c) => `<span lang="${COURSES[c].speechLang}">${COURSES[c].nativeName}</span>`).join(' · ')}</h1>
      <p>Choose your language<br><span lang="zh-Hans">请选择你的语言</span></p>
      <div class="lang-options">${OFFERED.map(
        (l) => `<button class="btn block${l === 'en' ? '' : ' primary'}" data-pick-lang="${l}">${LANG_NAME[l]}</button>`,
      ).join('')}</div>
      <p class="muted">You can change this later in Settings · 之后可以在“设置”中更改</p>
    </section>`;
  app.querySelectorAll<HTMLButtonElement>('[data-pick-lang]').forEach((b) =>
    b.addEventListener('click', () => {
      document.body.classList.remove('in-quiz');
      chooseLang(b.dataset.pickLang as Lang);
    }),
  );
}

const fetchJson = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);

async function boot() {
  app.innerHTML = '<p class="loading">불러오는 중… Loading… 加载中…</p>';
  const dir = course.dataPath;
  const [v, l, p, b, g, ko] = await Promise.all([
    fetch(`${dir}vocab.json`).then((r) => r.json()),
    fetch(`${dir}levels.json`).then((r) => r.json()),
    loadProgress(course.storeKey),
    fetch(`${dir}breakdown.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
    fetch(`${dir}grammar.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    // App-wide settings (language, daily goal, pinyin) are kept in the Korean record.
    course.id === 'ko' ? null : loadProgress(),
  ]);
  if (g?.points) grammar = g;
  vocab = v;
  levels = l;
  progress = ko ? withAppWide(p, ko) : p;
  breakdown = b;
  // Trying a language that isn't offered yet: #lang=zh (or #lang=en to go back).
  const asked = location.hash.match(/^#lang=(\w+)$/)?.[1] as Lang | undefined;
  if (asked === 'en' || asked === 'zh') {
    progress = { ...progress, settings: { ...progress.settings, lang: asked } };
    await commit(progress);
    history.replaceState(null, '', '#home');
  }
  // Topic keywords come from the English unit titles, so take them before any translation.
  topics = unitTopics(levels.units);
  const chosen: Lang = progress.settings.lang ?? 'en';
  await setLang(chosen);
  if (chosen === 'zh' && course.id === 'ko') setGlossSeparator('；');
  if (chosen !== 'en' && course.id === 'ko') {
    const [zv, zl, zg, zb] = await Promise.all([fetchJson(`./${chosen}/vocab.json`), fetchJson(`./${chosen}/levels.json`), fetchJson(`./${chosen}/grammar.json`), fetchJson(`./${chosen}/glosses.json`)]);
    glossLang = zb ?? {};
    applyVocabOverlay(vocab.entries, zv ?? {});
    if (zl) applyLevelsOverlay(levels, zl);
    if (zg) applyGrammarOverlay(grammar, zg);
    const cov = vocabCoverage(vocab.entries, zv ?? {});
    if (cov.missing.length) console.info(`${chosen}: ${cov.missing.length} of ${cov.senses} meanings not translated yet`);
  }
  for (const e of vocab.entries)
    for (const s of e.senses) {
      s.examples.forEach((ex, i) => {
        exampleKeys.set(ex, `${e.id}:${s.id}:${i}`);
        sentenceByKey.set(`${e.id}:${s.id}:${i}`, ex);
      });
      s.dialogues?.forEach((d, di) =>
        d.lines.forEach((l, li) => {
          exampleKeys.set(l, `${e.id}:${s.id}:d${di}:${li}`);
          sentenceByKey.set(`${e.id}:${s.id}:d${di}:${li}`, l);
        }),
      );
    }
  cards = allCards(vocab.entries);
  // Tab bar labels and icons.
  const tabIcons: Record<string, () => string> = { home: icon.home, words: icon.book, grammar: icon.grammar, read: icon.reader, settings: icon.gear };
  const tabNames: Record<string, string> = { home: tk('Home'), words: tk('Words'), grammar: tk('Grammar'), read: tk('Read'), settings: tk('Settings') };
  document.querySelectorAll<HTMLAnchorElement>('#tabs a').forEach((a) => {
    a.textContent = t(tabNames[a.dataset.tab!] ?? a.textContent ?? '');
    a.insertAdjacentHTML('afterbegin', tabIcons[a.dataset.tab!]?.() ?? '');
  });
  window.addEventListener('hashchange', () => route());
  if (!progress.settings.lang && OFFERED.length > 1) {
    renderLangPicker();
    return;
  }
  // Ask only new users (no Korean progress of any kind), and only when the answer can be saved.
  const started = [progress.learned, progress.cards, progress.days, progress.grammar ?? {}].some((r) => Object.keys(r).length);
  if (storedCourse() === null && OFFERED_COURSES.length > 1 && !started && canStore()) {
    renderCoursePicker();
    return;
  }
  onVoicesChanged(() => {
    if (location.hash === '#settings') route(false);
  });
  route();
  persisted = await requestPersistence();
  // Refresh the "word right now" when the app comes back to the foreground.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && (location.hash || '#home') === '#home') renderHome();
  });
}

async function registerOffline() {
  if (!('serviceWorker' in navigator) || location.hostname === 'localhost') return;
  try {
    await navigator.serviceWorker.register('./sw.js');
    await navigator.serviceWorker.ready;
    // Store everything this page loaded so the app opens in airplane mode.
    const urls = performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.startsWith(location.origin));
    const cache = await caches.open('korean-vocab-v6');
    await cache.addAll([...new Set([location.href.split('#')[0], ...urls])]);
  } catch (e) {
    console.warn('Offline support unavailable', e);
  }
}

boot().then(registerOffline).catch((e) => {
  app.innerHTML = `<section class="card"><p>${t('Could not load the word list.')} ${esc(String(e))}</p>${course.id !== 'ko' ? `<button class="btn primary block" id="back-ko" lang="ko">한국어</button>` : ''}</section>`;
  document.getElementById('back-ko')?.addEventListener('click', () => chooseCourse('ko'));
});
