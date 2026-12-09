// Saves learning progress on the phone in IndexedDB. Home-screen web apps on iOS keep
// IndexedDB, but we also ask for persistent storage and offer a JSON export as a backup.
import { emptyProgress, type Progress } from '../../core/srs';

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

export async function loadProgress(): Promise<Progress> {
  try {
    const db = await open();
    const value = await new Promise<Progress | undefined>((resolve, reject) => {
      const req = db.transaction(STORE).objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return value ? normalise(value) : emptyProgress();
  } catch {
    return emptyProgress();
  }
}

export async function saveProgress(p: Progress): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(p, KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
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
