// Korean pronunciation with the phone's built-in voices (free, offline once downloaded).
// iPhones ship several Korean voices; the "Enhanced"/"Premium" ones sound far more natural
// but must be downloaded once in iOS Settings. We pick the best one installed automatically,
// and the learner can override it in Settings.

export interface VoicePrefs {
  voice?: string; // voiceURI
  rate?: number;
}

let cached: SpeechSynthesisVoice[] = [];

export function voicesSupported(): boolean {
  return 'speechSynthesis' in window;
}

export function koreanVoices(): SpeechSynthesisVoice[] {
  if (!voicesSupported()) return [];
  const all = speechSynthesis.getVoices();
  if (all.length) cached = all;
  return cached
    .filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('ko'))
    .sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
}

/** Higher = more natural. Premium/enhanced/neural voices first, then the well-known iOS voices. */
export function score(v: SpeechSynthesisVoice): number {
  const n = `${v.name} ${v.voiceURI}`.toLowerCase();
  let s = 0;
  if (/premium/.test(n)) s += 40;
  if (/enhanced|neural|natural/.test(n)) s += 30;
  if (/yuna|sora|jian|suhyun|minsu|google/.test(n)) s += 5;
  if (/compact|eloquence|grandma|grandpa|rocko|shelley|flo|reed|sandy/.test(n)) s -= 20;
  if (v.localService) s += 1;
  return s;
}

export function quality(v: SpeechSynthesisVoice): 'best' | 'good' | 'basic' {
  const s = score(v);
  return s >= 30 ? 'best' : s >= 5 ? 'good' : 'basic';
}

export function pickVoice(prefs: VoicePrefs): SpeechSynthesisVoice | undefined {
  const list = koreanVoices();
  return list.find((v) => v.voiceURI === prefs.voice) ?? list[0];
}

export function speakKorean(text: string, prefs: VoicePrefs) {
  if (!voicesSupported()) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ko-KR';
  const v = pickVoice(prefs);
  if (v) u.voice = v;
  u.rate = prefs.rate ?? 0.9;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

/** Plays several sentences one after another (a conversation), without cutting the first short. */
export function speakKoreanLines(texts: string[], prefs: VoicePrefs) {
  if (!voicesSupported()) return;
  speechSynthesis.cancel();
  const v = pickVoice(prefs);
  for (const text of texts) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ko-KR';
    if (v) u.voice = v;
    u.rate = prefs.rate ?? 0.9;
    speechSynthesis.speak(u);
  }
}

/** Voices load asynchronously on some browsers; call back when the list changes. */
export function onVoicesChanged(cb: () => void) {
  if (!voicesSupported()) return;
  speechSynthesis.addEventListener?.('voiceschanged', () => {
    cached = speechSynthesis.getVoices();
    cb();
  });
}
