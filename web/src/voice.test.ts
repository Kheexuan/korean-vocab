import { describe, expect, it } from 'vitest';
import { quality, score } from './voice';

const v = (name: string, voiceURI = name, localService = true) => ({ name, voiceURI, localService, lang: 'ko-KR', default: false }) as SpeechSynthesisVoice;

describe('voice ranking', () => {
  it('puts premium and enhanced voices above basic ones', () => {
    const list = [v('Yuna'), v('Yuna (Premium)'), v('Rocko'), v('Yuna (Enhanced)', 'com.apple.voice.enhanced.ko-KR.Yuna')];
    const sorted = [...list].sort((a, b) => score(b) - score(a));
    expect(sorted.map((x) => x.name)).toEqual(['Yuna (Premium)', 'Yuna (Enhanced)', 'Yuna', 'Rocko']);
    expect(quality(v('Yuna (Premium)'))).toBe('best');
    expect(quality(v('Rocko'))).toBe('basic');
  });
});
