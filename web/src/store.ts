// Saves learning progress on the phone in IndexedDB. Home-screen web apps on iOS keep
// IndexedDB, but we also ask for persistent storage and offer a JSON export as a backup.
import { emptyProgress, type Progress } from '../../core/srs';
import type { CourseId } from '../../core/course';

const DB = 'korean-vocab';
const STORE = 'kv';
const KEY = 'progress';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadProgress(key = KEY): Promise<Progress> {
  try {
    const db = await open();
    const value = await new Promise<Progress | undefined>((resolve, reject) => {
      const req = db.transaction(STORE).objectStore(STORE).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return value ? normalise(value) : emptyProgress();
  } catch {
    return emptyProgress();
  }
}

export async function saveProgress(p: Progress, key = KEY): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(p, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Settings about the person or device, shared by every course; they are kept in the Korean record. */
export const APP_WIDE = ['lang', 'dailyGoal', 'pinyin'] as const;

/** The app-wide settings of a progress record (only the ones that are set). */
export function appWidePart(p: Progress): Partial<Progress['settings']> {
  const out: Partial<Progress['settings']> = {};
  for (const k of APP_WIDE) if (p.settings[k] !== undefined) (out as Record<string, unknown>)[k] = p.settings[k];
  return out;
}

/** Another course's progress with the app-wide settings taken from the Korean record. */
export function withAppWide(course: Progress, korean: Progress): Progress {
  const settings = { ...course.settings };
  for (const k of APP_WIDE) delete settings[k];
  return { ...course, settings: { ...settings, ...appWidePart(korean) } };
}

/** 'ok' when a backup file belongs to the open course, otherwise the course it belongs to. Files from before courses existed are Korean. */
export function importCheck(raw: unknown, course: CourseId): 'ok' | CourseId {
  const from: CourseId = (raw as { course?: string } | null)?.course === 'zh' ? 'zh' : 'ko';
  return from === course ? 'ok' : from;
}

/** Accepts older or imported files and fills in anything missing. */
export function normalise(raw: unknown): Progress {
  const base = emptyProgress();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<Progress>;
  if (r.version !== 1 || typeof r.cards !== 'object') throw new Error('Not a progress file from this app.');
  const cards = r.cards ?? {};
  // Older saves had no "learned" list: treat words already being quizzed as learned.
  const learned = r.learned ?? Object.fromEntries(Object.keys(cards).map((k) => [k.split(':')[0], cards[k].last_review ?? new Date().toISOString()]));
  return {
    version: 1,
    cards,
    days: r.days ?? {},
    learned,
    settings: { ...base.settings, ...(r.settings ?? {}) },
    grammar: r.grammar ?? {},
    ...(r.listenTest ? { listenTest: r.listenTest } : {}),
    ...(r.writeTest ? { writeTest: r.writeTest } : {}),
    ...(r.reviews ? { reviews: r.reviews } : {}),
    ...(Array.isArray(r.texts) ? { texts: r.texts } : {}),
  };
}

export async function requestPersistence(): Promise<boolean | undefined> {
  try {
    if (!navigator.storage?.persist) return undefined;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return undefined;
  }
}

/**
 * The Korean record for writing app-wide settings into: undefined when it could not be read
 * (so a failed read never replaces Korean progress with an empty record). Nothing stored yet is
 * an empty record, not a failure.
 */
export async function readProgressStrict(key = KEY): Promise<Progress | undefined> {
  try {
    const db = await open();
    const value = await new Promise<Progress | undefined>((resolve, reject) => {
      const req = db.transaction(STORE).objectStore(STORE).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return value ? normalise(value) : emptyProgress();
  } catch {
    return undefined;
  }
}

/** The Korean record with another course's app-wide settings; undefined when Korean could not be read. */
export function koreanWithAppWide(korean: Progress | undefined, from: Progress): Progress | undefined {
  return korean && { ...korean, settings: { ...korean.settings, ...appWidePart(from) } };
}
