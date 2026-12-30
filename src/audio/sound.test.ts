import { describe, expect, it, vi } from 'vitest';
import { bakeryMusic, Sound } from './sound';

describe('bakery music', () => {
  it('progresses from opening music through daytime to evening', () => {
    const sound = new Sound();
    for (const [expected, evening, rounds] of [
      ['morning', false, 0], ['day', false, 1], ['evening', true, 1],
    ] as const) {
      sound.setMusic(bakeryMusic(evening, rounds));
      expect(sound.musicMode).toBe(expected);
    }
    sound.setMusic('off');
    expect(sound.musicMode).toBe('off');
  });

  it('schedules three distinct arrangements and stops scheduling on mute', () => {
    vi.useFakeTimers();
    const frequencies: number[] = [];
    const gain = { setValueAtTime: vi.fn(), setTargetAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };
    const connect = vi.fn(() => ({ connect }));
    class AudioStub {
      state = 'running';
      sampleRate = 8000;
      currentTime = 1;
      createDynamicsCompressor = () => ({ connect, threshold: {}, ratio: {} });
      createGain = () => ({ connect, gain });
      createBuffer = () => ({ getChannelData: () => new Float32Array(1) });
      createBiquadFilter = () => ({ connect, frequency: gain });
      createOscillator = () => ({ connect, start: vi.fn(), stop: vi.fn(), frequency: {
        setValueAtTime: (f: number) => frequencies.push(f),
      } });
    }
    vi.stubGlobal('AudioContext', AudioStub);
    const sound = new Sound();
    try {
      sound.unlock();
      const phrases = ['morning', 'day', 'evening'].map(mode => {
        sound.setMusic(mode as 'morning' | 'day' | 'evening');
        vi.advanceTimersByTime(45);
        return frequencies.splice(0).join(',');
      });
      expect(phrases.every(Boolean)).toBe(true);
      expect(new Set(phrases).size).toBe(3);
      sound.configure({ voice: true, volume: .8, music: false });
      sound.setMusic('morning');
      vi.advanceTimersByTime(500);
      expect(frequencies).toHaveLength(0);
      expect(gain.setTargetAtTime).toHaveBeenCalledWith(0, 1, .5);
    } finally {
      sound.setMusic('off');
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });
});
