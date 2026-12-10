// Pronunciation with the phone's built-in voices for the course's language (Korean or Chinese; free, offline once downloaded).
// iPhones ship several Korean voices; the "Enhanced"/"Premium" ones sound far more natural
// but must be downloaded once in iOS Settings. We pick the best one installed automatically,
// and the learner can override it in Settings.

export interface VoicePrefs {
  voice?: string; // voiceURI
  rate?: number;
}

let cached: SpeechSynthesisVoice[] = [];

// The course's speech language (Korean unless the Chinese course is open).
let voicePrefix = 'ko';
let speechLang = 'ko-KR';
export function setVoiceLang(prefix: string, bcp47: string) {
  voicePrefix = prefix;
  speechLang = bcp47;
}

export function voicesSupported(): boolean {
  return 'speechSynthesis' in window;
}

export function courseVoices(): SpeechSynthesisVoice[] {
  if (!voicesSupported()) return [];
  const all = speechSynthesis.getVoices();
  if (all.length) cached = all;
  return cached
    // Chinese: Mandarin only (not Cantonese voices, zh-HK / yue).
    .filter((v) => { const l = v.lang.replace('_', '-').toLowerCase(); return l.startsWith(voicePrefix) && !/hk|yue/.test(l); })
    .sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
}

/** Higher = more natural. Premium/enhanced/neural voices first, then the well-known iOS voices. */
export function score(v: SpeechSynthesisVoice): number {
  const n = `${v.name} ${v.voiceURI}`.toLowerCase();
  let s = 0;
  if (/premium/.test(n)) s += 40;
  if (/enhanced|neural|natural/.test(n)) s += 30;
  if (/yuna|sora|jian|suhyun|minsu|google|tingting|meijia|lili|yu-shu|shanshan|xiaoxiao/.test(n)) s += 5;
  if (/compact|eloquence|grandma|grandpa|rocko|shelley|flo|reed|sandy/.test(n)) s -= 20;
  if (v.localService) s += 1;
  if (/zh[-_]cn/i.test(v.lang)) s += 2; // Mainland Mandarin before Taiwan voices
  return s;
}

export function quality(v: SpeechSynthesisVoice): 'best' | 'good' | 'basic' {
  const s = score(v);
  return s >= 30 ? 'best' : s >= 5 ? 'good' : 'basic';
}

export function pickVoice(prefs: VoicePrefs): SpeechSynthesisVoice | undefined {
  const list = courseVoices();
  return list.find((v) => v.voiceURI === prefs.voice) ?? list[0];
}

/** The voice's name without "(Enhanced)" etc., so two versions of one voice count as the same voice. */
export function baseName(v: SpeechSynthesisVoice): string {
  return v.name.replace(/\(.*?\)/g, '').replace(/[-–].*$/, '').trim().toLowerCase();
}

/**
 * A second voice for the other speaker in a conversation: the best-ranked Korean voice that is a
 * different voice from `main` (not just another quality of it). Undefined when there is none.
 */
export function partnerVoice(list: SpeechSynthesisVoice[], main: SpeechSynthesisVoice | undefined): SpeechSynthesisVoice | undefined {
  if (!main) return undefined;
  return [...list].sort((a, b) => score(b) - score(a)).find((v) => baseName(v) !== baseName(main));
}

// Each new playback bumps this, so an older conversation stops queueing its next line.
let playId = 0;

export function speakText(text: string, prefs: VoicePrefs) {
  if (!voicesSupported()) return;
  playId++;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = speechLang;
  const v = pickVoice(prefs);
  if (v) u.voice = v;
  u.rate = prefs.rate ?? 0.9;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

/** Plays several sentences one after another, alternating speakers (A, B, A …). */
export function speakLines(texts: string[], prefs: VoicePrefs) {
  speakConversation(texts.map((ko, i) => ({ s: i % 2 ? 'B' : 'A', ko })), prefs);
}

/**
 * Plays a conversation line by line with a short pause between lines. Speaker B gets a different
 * voice when the device has one, otherwise the same voice a little higher. `onLine` is told which
 * line is playing, and -1 when it has finished or was stopped.
 */
export function speakConversation(lines: { s: string; ko: string }[], prefs: VoicePrefs, onLine?: (i: number) => void) {
  if (!voicesSupported()) return;
  speechSynthesis.cancel();
  const id = ++playId;
  const a = pickVoice(prefs);
  const b = partnerVoice(courseVoices(), a);
  let i = 0;
  const next = () => {
    if (id !== playId) return onLine?.(-1);
    if (i >= lines.length) return onLine?.(-1);
    const line = lines[i];
    const u = new SpeechSynthesisUtterance(line.ko);
    u.lang = speechLang;
    const voice = line.s === 'B' ? b ?? a : a;
    if (voice) u.voice = voice;
    if (line.s === 'B' && !b) u.pitch = 1.25;
    u.rate = prefs.rate ?? 0.9;
    const done = () => {
      i++;
      setTimeout(next, 350);
    };
    u.onend = done;
    u.onerror = done;
    onLine?.(i);
    speechSynthesis.speak(u);
  };
  next();
}

/** Stops whatever is playing. */
export function stopSpeaking() {
  if (!voicesSupported()) return;
  playId++;
  speechSynthesis.cancel();
}

/** Voices load asynchronously on some browsers; call back when the list changes. */
export function onVoicesChanged(cb: () => void) {
  if (!voicesSupported()) return;
  speechSynthesis.addEventListener?.('voiceschanged', () => {
    cached = speechSynthesis.getVoices();
    cb();
  });
}
