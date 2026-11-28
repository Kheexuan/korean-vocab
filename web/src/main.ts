import './style.css';
import { pickWord } from '../../core/pick';
import { buildQuestion, glossText, type Direction, type Question } from '../../core/quiz';
import { isChecked, isMastered, isMature, knownWordIds, planSession, Rating, review, setLearned, type Progress } from '../../core/srs';
import { allCards, dialogueExample, type CardRef, type Dialogue, type Entry, type Example, type Levels, type Vocab } from '../../core/types';
import { loadProgress, normalise, requestPersistence, saveProgress } from './store';

const app = document.getElementById('app')!;

let vocab: Vocab;
let levels: Levels;
let cards: CardRef[];
let progress: Progress;
let persisted: boolean | undefined;

// ---------- helpers ----------

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function highlight(ex: Example): string {
  const i = ex.ko.indexOf(ex.form);
  if (i < 0) return esc(ex.ko);
  return esc(ex.ko.slice(0, i)) + `<mark>${esc(ex.form)}</mark>` + esc(ex.ko.slice(i + ex.form.length));
}

const POS_LABEL: Record<string, string> = {
  noun: 'noun', pronoun: 'pronoun', numeral: 'number', verb: 'verb', adjective: 'adjective',
  adverb: 'adverb', determiner: 'determiner', interjection: 'interjection', expression: 'phrase',
};

const LEVEL_LABEL: Record<string, string> = { haeyo: 'polite', hapsyo: 'formal', banmal: 'casual' };

function speakButton(text: string): string {
  return 'speechSynthesis' in window
    ? `<button class="speak" data-say="${esc(text)}" aria-label="Play pronunciation of ${esc(text)}">🔊</button>`
    : '';
}

function speak(text: string) {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ko-KR';
  const voice = speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-').startsWith('ko'));
  if (voice) u.voice = voice;
  u.rate = 0.9;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

function homographTag(e: Entry): string {
  return e.homograph ? `<sup class="hom" title="One of several words spelled ${esc(e.lemma)}">${e.homograph}</sup>` : '';
}

function wordHeader(e: Entry, big = true): string {
  return `
    <div class="word-head">
      <h2 class="${big ? 'lemma' : 'lemma small'}" lang="ko">${esc(e.lemma)}${homographTag(e)}</h2>
      ${speakButton(e.lemma)}
    </div>
    <p class="meta">${esc(e.rom)}${e.pron ? ` · [${esc(e.pron)}]` : ''} · ${POS_LABEL[e.pos] ?? e.pos}${e.hanja ? ` · <span lang="zh">${esc(e.hanja)}</span>` : ''}</p>`;
}

// Word-by-word breakdown of each example (built by tools/breakdown.py from data/lexicon.json).
interface Part { f: string; g: string; id?: string }
interface WordParts { w: string; p: Part[] }
let breakdown: Record<string, WordParts[]> = {};
const exampleKeys = new Map<object, string>();

function breakdownHtml(ex: object): string {
  const words = breakdown[exampleKeys.get(ex) ?? ''];
  if (!words?.length) return '';
  const part = (p: Part) => {
    const ko = `<span class="bd-ko" lang="ko">${esc(p.f)}</span>`;
    return `<span class="bd-part">${p.id ? `<a href="#word=${p.id}">${ko}</a>` : ko} <span class="bd-g">${esc(p.g)}</span></span>`;
  };
  return `
    <details class="bd">
      <summary>Word by word</summary>
      <ul>${words
        .map((w) => `<li><span class="bd-w" lang="ko">${esc(w.w)}</span><span class="bd-parts">${w.p.map(part).join('<span class="bd-plus">+</span>')}</span></li>`)
        .join('')}</ul>
    </details>`;
}

function exampleHtml(ex: Example): string {
  return `
    <li class="example">
      <p class="ko" lang="ko">${highlight(ex)} ${speakButton(ex.ko)}</p>
      <p class="en">${esc(ex.en)} <span class="lvl">${LEVEL_LABEL[ex.level] ?? ex.level}</span></p>
      ${breakdownHtml(ex)}
    </li>`;
}

function dialogueHtml(d: Dialogue): string {
  return `
    <li class="dialogue">${d.lines
      .map(
        (l) => `<div class="line">
          <span class="who who-${l.s}">${l.s}</span>
          <div class="line-body">
            <p class="ko" lang="ko">${l.ko.includes(d.form) ? highlight({ ko: l.ko, en: l.en, form: d.form, level: d.level }) : esc(l.ko)} ${speakButton(l.ko)}</p>
            <p class="en">${esc(l.en)}</p>
            ${breakdownHtml(l)}
          </div>
        </div>`,
      )
      .join('')}
      <span class="lvl">${LEVEL_LABEL[d.level] ?? d.level}</span>
    </li>`;
}

function checkButton(e: Entry): string {
  const on = isChecked(e, progress);
  return `<button class="check ${on ? 'on' : ''}" data-check="${e.id}" aria-pressed="${on}">${on ? '✓ Learned' : '○ Mark as learned'}</button>`;
}

function sensesHtml(e: Entry, examplesPerSense = 99, withDialogues = false): string {
  const many = e.senses.length > 1;
  const unlocked = isChecked(e, progress);
  return `<ol class="senses ${many ? 'numbered' : ''}">${e.senses
    .map(
      (s) => `
      <li>
        <p class="gloss">${esc(glossText(s.gloss))}</p>
        ${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}
        <ul class="examples">${s.examples.slice(0, examplesPerSense).map(exampleHtml).join('')}</ul>
        ${
          withDialogues && s.dialogues?.length
            ? unlocked
              ? `<p class="conv-title">In conversation</p><ul class="dialogues">${s.dialogues.map(dialogueHtml).join('')}</ul>`
              : `<p class="locked">🔒 Mark this word as learned to unlock real conversation examples.</p>`
            : ''
        }
      </li>`,
    )
    .join('')}</ol>`;
}

function relatedHtml(e: Entry): string {
  const rel = (e.related ?? []).map((id) => vocab.entries.find((x) => x.id === id)).filter(Boolean) as Entry[];
  if (!rel.length) return '';
  return `<p class="related">See also: ${rel
    .map((r) => `<a href="#word=${r.id}" lang="ko">${esc(r.lemma)}${r.homograph ? `<sup>${r.homograph}</sup>` : ''}</a> <span class="muted">${esc(r.senses[0].gloss[0])}</span>`)
    .join(' · ')}</p>`;
}

function bar(value: number, max: number, label: string): string {
  const pct = max ? Math.min(100, (value / max) * 100) : 0;
  return `<div class="bar" role="progressbar" aria-valuenow="${value}" aria-valuemax="${max}" aria-label="${esc(label)}"><span style="width:${pct.toFixed(1)}%"></span></div>`;
}

async function commit(next: Progress) {
  progress = next;
  await saveProgress(progress);
}

// ---------- screens ----------

function renderHome() {
  const now = new Date();
  const word = pickWord(vocab.entries, now);
  const session = planSession(cards, progress, now);
  const total = session.due.length + session.fresh.length;
  const tier = levels.tiers[0];
  const tierEntries = vocab.entries.filter((e) => e.tier === tier.id);
  const learned = tierEntries.filter((e) => isChecked(e, progress)).length;
  const mastered = tierEntries.filter((e) => isMastered(e, progress)).length;
  const checkedTotal = Object.keys(progress.learned).length;
  const next = tier.milestones.find((m) => m.words > learned) ?? tier.milestones[tier.milestones.length - 1];

  app.innerHTML = `
    <header class="top"><h1>한국어 <span>Daily Words</span></h1></header>

    <section class="card hero">
      <p class="eyebrow">Word right now</p>
      ${wordHeader(word)}
      ${sensesHtml(word, 1)}
      <div class="row spread"><a class="more" href="#word=${word.id}">All examples →</a>${checkButton(word)}</div>
    </section>

    <section class="card">
      <h3>Practice</h3>
      ${
        !checkedTotal
          ? `<p>The quiz uses the words you've learned. Mark words as learned on their page or in the word list.</p>
             <a class="btn primary" href="#words">Choose words</a>`
          : total
            ? `<p>${session.due.length} review${session.due.length === 1 ? '' : 's'} due · ${session.fresh.length} not quizzed yet · from your ${checkedTotal} learned word${checkedTotal === 1 ? '' : 's'}</p>
               <a class="btn primary" href="#quiz">Start quiz</a>`
            : `<p>All caught up on your ${checkedTotal} learned words. Come back later, or learn more words.</p><a class="btn" href="#quiz=extra">Practise anyway</a>`
      }
    </section>

    <section class="card">
      <h3>${esc(tier.name)} goal</h3>
      <p class="big-number">${learned} <span>/ ${tier.targetWords.toLocaleString()} words</span></p>
      ${bar(learned, tier.targetWords, `${tier.name} progress`)}
      <p class="muted">${mastered} mastered in quizzes · ${tierEntries.length} available so far · ${esc(tier.topik)}</p>
      <p class="milestone"><strong>Next milestone: ${next.words.toLocaleString()} words.</strong> ${esc(next.goal)}</p>
    </section>

    <section class="card">
      <h3>Units</h3>
      <ul class="units">${levels.units
        .map((u) => {
          const es = vocab.entries.filter((e) => e.unit === u.id);
          const done = es.filter((e) => isChecked(e, progress)).length;
          return `<li><a href="#words=${u.id}">
            <span class="unit-title">${u.id}. ${esc(u.title)}</span>
            <span class="muted">${done}/${es.length}</span>
            ${bar(done, es.length, u.title)}
            <span class="unit-goal">${esc(u.goal)}</span></a></li>`;
        })
        .join('')}</ul>
    </section>`;
}

function renderWord(id: string) {
  const e = vocab.entries.find((x) => x.id === id);
  if (!e) return renderNotFound();
  app.innerHTML = `
    <header class="top"><a class="back" href="#words=${e.unit}">← Words</a></header>
    <section class="card">
      ${wordHeader(e)}
      ${e.note ? `<p class="note">${esc(e.note)}</p>` : ''}
      <div class="row">${checkButton(e)}</div>
      ${sensesHtml(e, 99, true)}
      ${e.forms?.length ? `<p class="forms"><span class="muted">Forms you'll hear:</span> <span lang="ko">${e.forms.map(esc).join(', ')}</span></p>` : ''}
      ${relatedHtml(e)}
      <p class="status">${isMastered(e, progress) ? 'Mastered in quizzes' : isChecked(e, progress) ? 'Learned — in your quiz' : 'Not learned yet'}${e.review !== 'approved' ? ' · <span class="draft" title="Not yet checked by a native speaker">draft</span>' : ''}</p>
    </section>`;
}

// Words tab: search + filter on top, then one fold-out section per unit.
const wordsView = { query: '', filter: 'all' as 'all' | 'todo' | 'learned', open: new Set<number>() };

function wordRow(e: Entry): string {
  const on = isChecked(e, progress);
  return `<li class="${on ? 'is-on' : ''}">
    <a href="#word=${e.id}">
      <span class="wl-ko" lang="ko">${esc(e.lemma)}${e.homograph ? `<sup>${e.homograph}</sup>` : ''}</span>
      <span class="wl-en">${esc(e.senses.map((s) => s.gloss[0]).join(' · '))}</span>
    </a>
    <button class="tick ${on ? 'on' : ''}" data-check="${e.id}" aria-pressed="${on}" aria-label="${on ? 'Unmark' : 'Mark'} ${esc(e.lemma)} as learned">${on ? '✓' : ''}</button>
  </li>`;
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
    (e.forms ?? []).some((f) => f.includes(q)) ||
    e.senses.some((s) => s.gloss.some((g) => wordStart.test(g.toLowerCase())))
  );
}

function wordsBodyHtml(): string {
  const searching = wordsView.query.trim() !== '';
  if (searching) {
    const hits = vocab.entries.filter(matchesWord);
    return hits.length
      ? `<p class="muted result-count">${hits.length} word${hits.length === 1 ? '' : 's'} found</p><ul class="word-list">${hits.map(wordRow).join('')}</ul>`
      : `<p class="empty">No words match “${esc(wordsView.query)}”.</p>`;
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
          <span class="unit-num ${complete ? 'done' : ''}">${complete ? '✓' : u.id}</span>
          <span class="unit-info">
            <span class="unit-title">${esc(u.title)}</span>
            <span class="unit-meta">${done} / ${all.length} learned</span>
            ${bar(done, all.length, u.title)}
          </span>
          <span class="chev" aria-hidden="true">›</span>
        </button>
        ${
          open
            ? `<div class="unit-body">
                <p class="unit-goal">${esc(u.goal)}</p>
                ${shown.length ? `<ul class="word-list">${shown.map(wordRow).join('')}</ul>` : `<p class="empty">Nothing here for this filter.</p>`}
                <button class="btn small" data-markall="${u.id}">${complete ? 'Unmark all in this unit' : 'Mark all in this unit as learned'}</button>
              </div>`
            : ''
        }
      </section>`;
  };
  // Group units under their level (Beginner, Intermediate, Expert).
  return levels.tiers
    .map((t) => {
      const units = levels.units.filter((u) => u.tier === t.id && vocab.entries.some((e) => e.unit === u.id));
      if (!units.length) return '';
      const words = vocab.entries.filter((e) => e.tier === t.id);
      const done = words.filter((e) => isChecked(e, progress)).length;
      return `<h2 class="tier-head">${esc(t.name)} <span>${esc(t.topik)} · ${done}/${words.length}</span></h2>${units.map(unitHtml).join('')}`;
    })
    .join('');
}

let lastWordsUnit: number | undefined;

function renderWords(unitId?: number) {
  // Only act on a unit link when it is newly followed, not on every re-render.
  const followUnit = unitId !== undefined && unitId !== lastWordsUnit;
  lastWordsUnit = unitId;
  if (followUnit) wordsView.open.add(unitId!);
  if (!wordsView.open.size) {
    // Open the first unit that isn't finished yet.
    const first = levels.units.find((u) => vocab.entries.some((e) => e.unit === u.id && !isChecked(e, progress)));
    if (first) wordsView.open.add(first.id);
  }
  const learned = vocab.entries.filter((e) => isChecked(e, progress)).length;
  app.innerHTML = `
    <header class="top words-top">
      <div>
        <h1>Words</h1>
        <p class="muted sub">${learned} of ${vocab.entries.length} learned · tap ○ to mark</p>
      </div>
    </header>
    <div class="words-tools">
      <input type="search" id="word-search" placeholder="Search Korean or English" value="${esc(wordsView.query)}" autocomplete="off" />
      <div class="segmented small" role="radiogroup" aria-label="Show">
        ${(['all', 'todo', 'learned'] as const)
          .map((f) => `<button role="radio" aria-checked="${wordsView.filter === f}" data-filter="${f}">${{ all: 'All', todo: 'To learn', learned: 'Learned' }[f]}</button>`)
          .join('')}
      </div>
    </div>
    <div id="words-body">${wordsBodyHtml()}</div>`;

  const body = app.querySelector<HTMLElement>('#words-body')!;
  const refresh = () => { body.innerHTML = wordsBodyHtml(); };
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

function renderSettings() {
  const dataUrl = new URL('vocab.json', location.href).href;
  const appUrl = location.href.split('#')[0];
  app.innerHTML = `
    <header class="top"><h1>Settings</h1></header>
    <section class="card">
      <h3>Questions per quiz</h3>
      <p class="muted">The quiz asks about the words you've marked as learned — each meaning separately — and brings back the ones you're about to forget.</p>
      <div class="segmented" role="radiogroup">${[10, 20, 30, 50]
        .map((n) => `<button role="radio" aria-checked="${progress.settings.quizSize === n}" data-size="${n}">${n}</button>`)
        .join('')}</div>
    </section>
    <section class="card">
      <h3>Home-screen widget</h3>
      <p>The widget runs in the free <strong>Scriptable</strong> app. Paste these two addresses at the top of the widget script:</p>
      <label class="copy">Word list<input readonly value="${esc(dataUrl)}" /></label>
      <label class="copy">This app<input readonly value="${esc(appUrl)}" /></label>
      <p class="muted">Full steps are in the project README.</p>
    </section>
    <section class="card">
      <h3>Your progress</h3>
      <p class="muted">Saved on this phone${persisted ? ' (protected storage)' : ''}. Export a backup now and then.</p>
      <div class="row">
        <button class="btn" id="export">Export</button>
        <label class="btn">Import<input type="file" id="import" accept="application/json,.json" hidden /></label>
        <button class="btn danger" id="reset">Reset</button>
      </div>
    </section>
    <section class="card about">
      <h3>About the words</h3>
      <p>${vocab.entries.length} words, ordered by how often they come up in everyday conversation. Meanings and example sentences are original and are being checked against the National Institute of Korean Language's Basic Korean Dictionary (한국어기초사전) and by a native speaker.</p>
      <p class="muted">${vocab.entries.filter((e) => e.review === 'approved').length} of ${vocab.entries.length} entries have been approved by a native speaker so far; the rest are marked draft. Data version ${esc(vocab.meta.version)}.</p>
    </section>`;

  app.querySelectorAll<HTMLButtonElement>('[data-size]').forEach((b) =>
    b.addEventListener('click', async () => {
      await commit({ ...progress, settings: { ...progress.settings, quizSize: Number(b.dataset.size) } });
      renderSettings();
    }),
  );
  app.querySelector('#export')!.addEventListener('click', () => {
    const payload = { ...progress, known: knownWordIds(vocab.entries, progress), exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `korean-progress-${new Date().toISOString().slice(0, 10)}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  app.querySelector<HTMLInputElement>('#import')!.addEventListener('change', async (ev) => {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const next = normalise(JSON.parse(await file.text()));
      if (!confirm(`Replace your current progress with this file (${Object.keys(next.cards).length} cards)?`)) return;
      await commit(next);
      alert('Progress imported.');
      renderSettings();
    } catch (e) {
      alert(`Could not import: ${(e as Error).message}`);
    }
  });
  app.querySelector('#reset')!.addEventListener('click', async () => {
    if (!confirm('Delete all your progress on this phone? This cannot be undone unless you exported a backup.')) return;
    await commit({ version: 1, cards: {}, days: {}, learned: {}, settings: progress.settings });
    renderSettings();
  });
}

function renderNotFound() {
  app.innerHTML = `<section class="card"><p>Page not found.</p><a class="btn" href="#home">Home</a></section>`;
}

// ---------- quiz ----------

interface QuizState {
  queue: { card: CardRef; isNew: boolean; tries: number }[];
  current?: { card: CardRef; isNew: boolean; tries: number };
  question?: Question;
  /** Set when the question uses a conversation example (for words you know well). */
  dialogue?: Dialogue;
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
  const direction: Direction = item.isNew || Math.random() < 0.5 ? 'ko-en' : 'en-ko';
  quiz.question = buildQuestion(item.card, cards, direction);
  // Words you already know well are asked inside a real conversation line instead of a basic sentence.
  const dialogues = item.card.sense.dialogues ?? [];
  quiz.dialogue = isMature(item.card.key, progress) && dialogues.length ? dialogues[Math.floor(Math.random() * dialogues.length)] : undefined;
  if (quiz.dialogue) quiz.question.context = dialogueExample(quiz.dialogue);
  quiz.chosen = undefined;
  quiz.stage = 'ask';
  renderQuiz();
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

function renderQuiz() {
  if (!quiz) return;
  const remaining = quiz.queue.length + (quiz.stage === 'done' ? 0 : 1);
  const head = `<header class="top quiz-top"><a class="back" href="#home">✕</a><span class="muted">${remaining} left</span></header>`;

  if (quiz.stage === 'done') {
    app.innerHTML = `${head}
      <section class="card center">
        <h2>${quiz.answered ? 'Nice work!' : 'Nothing to practise right now'}</h2>
        ${quiz.answered ? `<p class="big-number">${quiz.correct} <span>/ ${quiz.answered} correct</span></p>` : ''}
        <a class="btn primary" href="#home">Back home</a>
      </section>`;
    return;
  }

  const q = quiz.question!;
  const { entry, sense } = q.card;

  if (quiz.stage === 'intro') {
    app.innerHTML = `${head}
      <section class="card">
        <p class="eyebrow">New word${entry.senses.length > 1 ? ` · meaning ${entry.senses.indexOf(sense) + 1} of ${entry.senses.length}` : ''}</p>
        ${wordHeader(entry)}
        <p class="gloss big">${esc(glossText(sense.gloss))}</p>
        ${sense.note ? `<p class="note">${esc(sense.note)}</p>` : ''}
        <ul class="examples">${sense.examples.map(exampleHtml).join('')}</ul>
        ${entry.note ? `<p class="note">${esc(entry.note)}</p>` : ''}
        <button class="btn primary" id="go">Got it — quiz me</button>
      </section>`;
    app.querySelector('#go')!.addEventListener('click', () => {
      quiz!.stage = 'ask';
      renderQuiz();
    });
    return;
  }

  const koPrompt = q.direction === 'ko-en';
  const prompt = koPrompt
    ? `<p class="eyebrow">${quiz.dialogue ? 'In conversation — what does this mean here?' : 'What does this mean here?'}</p>
       <h2 class="lemma" lang="ko">${esc(entry.lemma)}</h2>
       <p class="context ko" lang="ko">${highlight(q.context)}</p>`
    : `<p class="eyebrow">Which Korean word fits?</p>
       <h2 class="prompt-en">${esc(q.prompt)}</h2>
       <p class="context">${esc(q.context.en)}</p>`;

  const fb = quiz.stage === 'feedback';
  const right = fb && quiz.chosen === q.answerIndex;
  app.innerHTML = `${head}
    <section class="card">
      ${prompt}
      <div class="options ${koPrompt ? '' : 'ko-options'}">${q.options
        .map((o, i) => {
          const cls = fb ? (i === q.answerIndex ? 'right' : i === quiz!.chosen ? 'wrong' : 'dim') : '';
          return `<button class="option ${cls}" data-i="${i}" ${fb ? 'disabled' : ''} ${koPrompt ? '' : 'lang="ko"'}>${esc(o)}</button>`;
        })
        .join('')}</div>
      ${
        fb
          ? `<div class="feedback ${right ? 'ok' : 'no'}">
              <p class="verdict">${right ? '✓ Correct' : '✗ Not quite'}</p>
              ${wordHeader(entry, false)}
              <p class="gloss">${esc(glossText(sense.gloss))}</p>
              ${quiz.dialogue ? `<p class="conv-title">The whole conversation</p><ul class="dialogues">${dialogueHtml(quiz.dialogue)}</ul>` : `<ul class="examples">${exampleHtml(q.context)}</ul>`}
              ${entry.senses.length > 1 ? `<p class="muted">This word has ${entry.senses.length} meanings. <a href="#word=${entry.id}" target="_self">See all</a></p>` : ''}
              <button class="btn primary" id="next">Next</button>
            </div>`
          : ''
      }
    </section>`;

  app.querySelectorAll<HTMLButtonElement>('.option').forEach((b) => b.addEventListener('click', () => answer(Number(b.dataset.i))));
  app.querySelector('#next')?.addEventListener('click', nextQuestion);
  if (fb && koPrompt === false && right) speak(entry.lemma);
}

// ---------- router ----------

function route(resetScroll = true) {
  const hash = location.hash.slice(1) || 'home';
  const [name, arg] = hash.split('=');
  document.querySelectorAll<HTMLAnchorElement>('#tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === name || (name === 'word' && a.dataset.tab === 'words')));
  document.body.classList.toggle('in-quiz', name === 'quiz');
  if (name !== 'quiz') quiz = null;
  if (resetScroll) window.scrollTo(0, 0);
  switch (name) {
    case 'home': return renderHome();
    case 'word': return renderWord(arg);
    case 'words': return renderWords(arg ? Number(arg) : undefined);
    case 'settings': return renderSettings();
    case 'quiz': return startQuiz(arg === 'extra');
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
  const btn = (ev.target as HTMLElement).closest<HTMLElement>('[data-say]');
  if (btn) {
    ev.preventDefault();
    speak(btn.dataset.say!);
  }
});

async function boot() {
  app.innerHTML = '<p class="loading">불러오는 중… Loading…</p>';
  const [v, l, p, b] = await Promise.all([
    fetch('./vocab.json').then((r) => r.json()),
    fetch('./levels.json').then((r) => r.json()),
    loadProgress(),
    fetch('./breakdown.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
  ]);
  vocab = v;
  levels = l;
  progress = p;
  breakdown = b;
  for (const e of vocab.entries)
    for (const s of e.senses) {
      s.examples.forEach((ex, i) => exampleKeys.set(ex, `${e.id}:${s.id}:${i}`));
      s.dialogues?.forEach((d, di) => d.lines.forEach((l, li) => exampleKeys.set(l, `${e.id}:${s.id}:d${di}:${li}`)));
    }
  cards = allCards(vocab.entries);
  window.addEventListener('hashchange', () => route());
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
    const cache = await caches.open('korean-vocab-v2');
    await cache.addAll([...new Set([location.href.split('#')[0], ...urls])]);
  } catch (e) {
    console.warn('Offline support unavailable', e);
  }
}

boot().then(registerOffline).catch((e) => {
  app.innerHTML = `<section class="card"><p>Could not load the word list. ${esc(String(e))}</p></section>`;
});
