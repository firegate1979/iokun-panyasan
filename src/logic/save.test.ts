import { describe, expect, it } from 'vitest';
import {
  dayKey, finishSession, freshSave, loadSave, noteRound, noteWord, openCapsule, recordOutcome, rollDay,
  SAVE_KEY, sleep, storeSave, wake,
} from './save';
import { advanceTime, grantTime, MINUTE, newPlayTime, remainingMs } from './playTime';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const day = '2026-12-20';

describe('local play time and bedtime', () => {
  it('defaults to 20 minutes and four-round rewards have no cap', () => {
    let s = freshSave(day);
    expect(s.settings).toMatchObject({ nickname: 'いお', timeLimit: 20, crowd: 8, level: 'auto', voice: true });
    for (let i = 0; i < 8; i++) s = openCapsule(finishSession(s, 'word'));
    expect(s.today.sessions).toBe(8);
    expect(remainingMs(s.playTime, s.settings.timeLimit)).toBe(20 * MINUTE);
    expect(s.today.asleep).toBe(false);
  });

  it.each([[10, 10 * MINUTE], [20, 20 * MINUTE], [30, 30 * MINUTE], [0, Infinity]] as const)(
    'charges only foreground monotonic time with limit %s', (limit, budget) => {
      const start = newPlayTime(day);
      const t = Date.parse(day + 'T00:00:00+09:00');
      const sample = (mono: number) => ({ wall: t + mono, mono });
      const inParent = advanceTime(start, sample(0), sample(90_000), false);
      const inBackground = advanceTime(inParent, sample(90_000), sample(180_000), false);
      expect(inBackground).toBe(start);
      const elapsed = limit * MINUTE;
      const played = advanceTime(inBackground, sample(180_000), sample(180_000 + elapsed), true);
      expect(remainingMs(start, limit)).toBe(budget);
      expect(remainingMs(played, limit)).toBe(limit ? 0 : Infinity);
    },
  );

  it('splits an active interval at JST midnight and never charges the hidden interval', () => {
    const before = { wall: Date.parse('2026-12-19T14:59:50Z'), mono: 240_000 };
    const after = { wall: before.wall + 15_000, mono: before.mono + 15_000 };
    const start = { ...newPlayTime('2026-12-19'), usedMs: 410_000, wakes: 1 };
    expect(dayKey(new Date(after.wall))).toBe(day);
    expect(advanceTime(start, before, after, true)).toEqual({ ...newPlayTime(day), usedMs: 5_000 });
    expect(advanceTime(start, before, after, false)).toEqual(newPlayTime(day));
  });

  it.each([[1, 20], [2, 20], [3, 30], [5, 30], [0, 0]])('migrates %s legacy capsules to %s minutes once', (sessionsPerDay, limit) => {
    const st = mem();
    const legacy = freshSave(day);
    st.setItem(SAVE_KEY, JSON.stringify({ ...legacy, settings: { ...legacy.settings, timeLimit: undefined, sessionsPerDay } }));
    const s = loadSave(st, day);
    expect(s.settings.timeLimit).toBe(limit);
    expect(s.migrationNotice).toBe(true);
    storeSave({ ...s, migrationNotice: false }, st);
    expect(loadSave(st, day).migrationNotice).toBeUndefined();
  });

  it('restores the lock saved at closing and wake preserves every play count', () => {
    const st = mem();
    const s = openCapsule(finishSession(noteWord(freshSave(day), 'w_dog'), 'word'));
    storeSave(sleep(s), st);
    const locked = loadSave(st, day);
    expect(locked.today.asleep).toBe(true);
    const awake = wake(locked);
    expect(awake.today).toEqual(s.today);
    expect(awake.opened).toBe(s.opened);
    expect(awake.playTime.wakes).toBe(1);
    expect(remainingMs(awake.playTime, 20)).toBe(20 * MINUTE);
  });

  it('extends the current grant, including five fresh minutes after expiry', () => {
    const used = { ...newPlayTime(day), usedMs: 23 * MINUTE };
    expect(remainingMs(grantTime(used, 20, true), 20)).toBe(5 * MINUTE);
    expect(remainingMs(grantTime(used, 30, true), 30)).toBe(12 * MINUTE);
  });

  it('counts free exploration and feeding without adding a ZPD sample', () => {
    const s = freshSave(day);
    for (const [kind, level] of [['word', 0], ['feed', 4], ['peek', 0]] as const) {
      const sampled = recordOutcome(s, kind, undefined);
      expect(sampled).toBe(s);
      const played = noteRound(sampled, kind, undefined, level);
      expect(played.stats?.kinds[kind]).toBe(1);
      expect(played.today.ff).toBeUndefined();
    }
  });

  it('starts the next day awake, keeping the preceding day’s record', () => {
    const s = noteWord(finishSession(freshSave('2026-12-19'), 'word'), 'w_apple');
    const next = rollDay(sleep(s), day);
    expect(next.today).toMatchObject({ day, sessions: 0, asleep: false });
    expect(next.history.map(d => d.day)).toEqual(['2026-12-19']);
  });

  it('round-trips local progress, including an earned but unopened capsule', () => {
    const st = mem();
    const s = { ...finishSession(freshSave(day), 'word'), pendingCapsule: true };
    storeSave(s, st);
    expect(loadSave(st, day)).toEqual(s);
    storeSave(openCapsule(s), st);
    expect(loadSave(st, day).pendingCapsule).toBeUndefined();
    expect(loadSave(st, day).opened).toBe(1);
  });

  it('repairs invalid settings and tolerates corrupt storage', () => {
    const st = mem();
    const s = freshSave(day);
    st.setItem(SAVE_KEY, JSON.stringify({ ...s, settings: { ...s.settings, crowd: 99, timeLimit: 7, volume: 5, level: 'x' } }));
    expect(loadSave(st, day).settings).toMatchObject({ crowd: 8, timeLimit: 20, volume: 1, level: 'auto' });
    st.setItem(SAVE_KEY, '{broken');
    expect(loadSave(st, day).opened).toBe(0);
    expect(JSON.stringify(s)).not.toMatch(/photo|image|jpeg|blob/i);
  });
});
