import { describe, expect, it } from 'vitest';
import {
  bedtimeDue, canPlay, finishSession, freshSave, loadSave, noteWord, openCapsule, rollDay, SAVE_KEY,
  sessionsLeft, sleep, storeSave, wake, type Save,
} from './save';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

describe('session and おやすみ lock', () => {
  it('defaults: nickname いお, one capsule before bedtime, crowd 8, auto level', () => {
    const s = freshSave('2026-12-19');
    expect(s.settings).toMatchObject({ nickname: 'いお', sessionsPerDay: 1, crowd: 8, level: 'auto', voice: true });
  });
  it('after the set number of capsules it is bedtime and play is closed', () => {
    let s = freshSave('2026-12-19');
    expect(canPlay(s)).toBe(true);
    s = openCapsule(finishSession(s, 'word'));
    expect(sessionsLeft(s)).toBe(0);
    expect(bedtimeDue(s)).toBe(true);
    expect(canPlay(s)).toBe(false);
  });
  it('asleep stays asleep (no "もっと") until the parent wakes the bakery', () => {
    let s = sleep(freshSave('2026-12-19'));
    expect(canPlay(s)).toBe(false);
    s = rollDay(s, '2026-12-19');
    expect(s.today.asleep).toBe(true);
    s = wake(s);
    expect(canPlay(s)).toBe(true);
    expect(s.today.sessions).toBe(0);
  });
  it('a new day starts fresh and keeps a short history', () => {
    let s = noteWord(finishSession(freshSave('2026-12-18'), 'word'), 'w_apple');
    s = rollDay(sleep(s), '2026-12-19');
    expect(s.today).toMatchObject({ day: '2026-12-19', sessions: 0, asleep: false });
    expect(s.history.map((d) => d.day)).toEqual(['2026-12-18']);
  });
  it('respects 2/3/5/unlimited capsules', () => {
    for (const n of [2, 3, 5] as const) {
      let s: Save = { ...freshSave('d'), settings: { ...freshSave('d').settings, sessionsPerDay: n } };
      for (let i = 0; i < n - 1; i++) s = finishSession(s, 'feed');
      expect(canPlay(s)).toBe(true);
      expect(bedtimeDue(finishSession(s, 'feed'))).toBe(true);
    }
    let u: Save = { ...freshSave('d'), settings: { ...freshSave('d').settings, sessionsPerDay: 0 } };
    for (let i = 0; i < 20; i++) u = finishSession(u, 'peek');
    expect(canPlay(u)).toBe(true);
    expect(sessionsLeft(u)).toBe(Infinity);
  });
  it('round-trips through storage and repairs bad values', () => {
    const st = mem();
    const s = noteWord(freshSave('2026-12-19'), 'w_dog');
    storeSave(s, st);
    expect(loadSave(st, '2026-12-19')).toEqual(s);
    st.setItem(SAVE_KEY, JSON.stringify({ ...s, settings: { ...s.settings, crowd: 99, sessionsPerDay: 7, volume: 5, level: 'x' } }));
    expect(loadSave(st, '2026-12-19').settings).toMatchObject({ crowd: 8, sessionsPerDay: 1, volume: 1, level: 'auto' });
    st.setItem(SAVE_KEY, '{broken');
    expect(loadSave(st, '2026-12-19').opened).toBe(0);
  });
  it('the save never holds photos', () => {
    const json = JSON.stringify(freshSave('d'));
    expect(json).not.toMatch(/photo|image|jpeg|blob/i);
  });
});
