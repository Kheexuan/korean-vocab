import { describe, expect, it } from 'vitest';
import { baseName, partnerVoice, quality, score } from './voice';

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

describe('second speaker voice', () => {
  it('picks a different voice, not another quality of the same one', () => {
    const yuna = v('Yuna (Premium)');
    const list = [yuna, v('Yuna'), v('Yuna (Enhanced)'), v('Minsu'), v('Sora (Enhanced)')];
    expect(baseName(v('Yuna (Enhanced)'))).toBe('yuna');
    expect(partnerVoice(list, yuna)?.name).toBe('Sora (Enhanced)');
    expect(partnerVoice([yuna, v('Yuna')], yuna)).toBeUndefined();
    expect(partnerVoice([], undefined)).toBeUndefined();
  });
});
