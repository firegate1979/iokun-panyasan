import { describe, expect, it } from 'vitest';
import {
  canDiscoverBread, discoverBread, learnWord, sanitizeSave, showcaseBread, specialBreadProgress,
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

  it('returns every L0 play to L1 after two completions, including assisted completions', () => {
    for (const kind of ['word', 'peek', 'wash', 'bake', 'ride'] as const) {
      const s = freshSave(day);
      s.zpd[kind] = { level: 0, hist: [] };
      const first = recordOutcome(s, kind);
      expect(first.zpd[kind].level).toBe(0);
      expect(recordOutcome(first, kind).zpd[kind]).toEqual({ level: 1, hist: [] });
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

describe('v2.1 one-time lift for saves that already played a lot', () => {
  // A save eligible for the v2.1 lift only.
  const stuck = () => {
    const { zpdBoostV21: _, ...s } = freshSave(day);
    return {
      ...s,
      settings: { ...s.settings, level: 1 },
      zpd: { word: { level: 0, hist: [{ day, firstTry: false }] }, feed: { level: 1, hist: [] }, peek: { level: 2, hist: [] },
        match: { level: 1, hist: [{ day, firstTry: true }] }, wash: { level: 1, hist: [] }, bake: { level: 1, hist: [] }, ride: { level: 3, hist: [] } },
      stats: { words: {}, feed: { 1: 19, 2: 0, 3: 0, 4: 0 }, rounds: 59, repeats: 0,
        kinds: { word: 10, feed: 19, peek: 15, match: 4, wash: 2, bake: 5, ride: 4 } },
    };
  };

  it('lifts every play to at least L2 once, keeps higher levels, clears old misses and stays adaptive', () => {
    const st = mem();
    st.setItem(SAVE_KEY, JSON.stringify(stuck()));
    const s = loadSave(st, day);
    expect(s.zpdBoostV21).toBe(true);
    expect(s.settings.level).toBe('auto');
    expect(Object.fromEntries(Object.entries(s.zpd).map(([k, z]) => [k, z.level])))
      .toEqual({ word: 2, feed: 2, peek: 2, match: 2, wash: 2, bake: 2, ride: 3 });
    for (const z of Object.values(s.zpd)) expect(z.hist).toEqual([]);
    // once only: a later step down (or a parent's choice) is respected on the next load
    storeSave({ ...s, zpd: { ...s.zpd, word: { level: 1, hist: [] } } }, st);
    expect(loadSave(st, day).zpd.word.level).toBe(1);
  });

  it('a lifted feed climbs to L4 the same day with eight first-try rounds', () => {
    const st = mem();
    st.setItem(SAVE_KEY, JSON.stringify(stuck()));
    let s = loadSave(st, day);
    for (let i = 0; i < 8; i++) s = recordOutcome(s, 'feed', true);
    expect(s.zpd.feed.level).toBe(4);
  });

  it('leaves a new player alone (and never lifts them later)', () => {
    const st = mem();
    const { zpdBoostV21: _, ...young } = freshSave(day);
    st.setItem(SAVE_KEY, JSON.stringify({ ...young, stats: { words: {}, feed: { 1: 3, 2: 0, 3: 0, 4: 0 }, rounds: 6, repeats: 0,
      kinds: { word: 3, feed: 3, peek: 0, match: 0, wash: 0, bake: 0, ride: 0 } } }));
    const s = loadSave(st, day);
    expect(s.zpdBoostV21).toBe(true);
    expect(s.zpd.word.level).toBe(1);
    storeSave({ ...s, stats: { ...s.stats!, rounds: 60, kinds: { ...s.stats!.kinds, word: 30 } } }, st);
    expect(loadSave(st, day).zpd.word.level).toBe(1);
  });
});

it('v2.2 boosts a 338-round save once and caps later automatic advances at level four', () => {
  const st = mem();
  const s = freshSave(day);
  const stats = { words: {}, feed: { 1: 100, 2: 0, 3: 0, 4: 0 }, rounds: 338, repeats: 0,
    kinds: { word: 100, feed: 100, peek: 98, match: 10, wash: 10, bake: 10, ride: 10 } };
  const old = { ...s, zpd: { ...s.zpd, word: { level: 3, hist: [] }, peek: { level: 3, hist: [] } },
    settings: { ...s.settings, level: 1 }, stats };
  st.setItem(SAVE_KEY, JSON.stringify({ ...old, stats: { ...stats, rounds: 99 } }));
  expect(loadSave(st, day).zpdBoostV22).toBeUndefined();
  st.setItem(SAVE_KEY, JSON.stringify(old));
  let up = loadSave(st, day);
  expect(up.zpdBoostV22).toBe(true);
  expect(up.settings.level).toBe('auto');
  expect(Object.fromEntries(Object.entries(up.zpd).map(([k, z]) => [k, z.level])))
    .toEqual({ word: 4, peek: 4, feed: 3, match: 3, wash: 3, bake: 3, ride: 3 });
  for (let i = 0; i < 12; i++) up = recordOutcome(up, 'feed', true);
  storeSave({ ...up, zpd: { ...up.zpd, word: { level: 1, hist: [] } } }, st);
  const restored = loadSave(st, day);
  expect(restored.zpd.word.level).toBe(1);
  expect(restored.zpd.feed.level).toBe(4);
});


describe('bakery collection and vocabulary', () => {
  it('preserves the legacy opening base and discovers at most one special bread per day', () => {
    const complete = { ...freshSave(day), opened: 70, legacyBase: 18, v2Opened: 52, pendingCapsule: true, queuedCapsules: 1 };
    expect(specialBreadProgress(complete)).toBe(0);
    expect(canDiscoverBread({ ...complete, v2Opened: 51 })).toBe(false);
    const first = discoverBread(complete);
    expect(first).toMatchObject({ opened: 71, v2Opened: 52, specialBreads: { count: 1, day }, pendingCapsule: true });
    expect(specialBreadProgress(first)).toBe(1);
    const reloaded = sanitizeSave(JSON.parse(JSON.stringify(first)), day);
    expect(discoverBread(reloaded)).toBe(reloaded);
    const nextDay = rollDay(reloaded, '2026-12-21');
    expect(discoverBread(nextDay)).toMatchObject({ opened: 72, v2Opened: 52, specialBreads: { count: 2 } });
  });

  it('uses excess openings already in the save and keeps baked bread when a day rolls over', () => {
    const s = showcaseBread({ ...freshSave(day), opened: 66, v2Opened: 52 }, { shape: 'star', topping: 'melon' });
    expect(specialBreadProgress(s)).toBe(3);
    const first = discoverBread(s);
    expect(first.opened).toBe(66);
    const tomorrow = sanitizeSave(first, '2026-12-21');
    expect(tomorrow.todayShowcase).toBeUndefined();
    expect(tomorrow.bakedCollection).toEqual(s.todayShowcase);
    expect(discoverBread(tomorrow).specialBreads?.count).toBe(2);
  });

  it('keeps an old word count, records manual support and requires a later day for recall', () => {
    const old = noteWord(freshSave(day), 'w_apple');
    let save = sanitizeSave(JSON.parse(JSON.stringify(old)), day);
    expect(save.vocabulary?.w_apple).toEqual({ touched: true, firstDay: day });
    save = learnWord(save, 'w_apple', 'support');
    save = learnWord(save, 'w_apple', 'independent');
    expect(save.vocabulary?.w_apple).toEqual({ touched: true, firstDay: day, supported: true });
    const tomorrow = '2026-12-21';
    save = learnWord(rollDay(save, tomorrow), 'w_apple', 'independent');
    save = learnWord(save, 'w_bus', 'independent');
    const reload = sanitizeSave(JSON.parse(JSON.stringify(save)), tomorrow);
    expect(reload.vocabulary).toEqual({
      w_apple: { touched: true, firstDay: day, supported: true, retained: true },
      w_bus: { touched: true, firstDay: tomorrow },
    });
    expect(reload.stats?.words).toEqual(old.stats?.words);
  });

  it('migrates existing showcase bread into the permanent shelf', () => {
    const old = { ...freshSave(day), todayShowcase: [{ shape: 'round', color: 'pink' }] };
    const next = sanitizeSave(old, '2026-12-21');
    expect(next.bakedCollection).toEqual(old.todayShowcase);
    expect(next.todayShowcase).toBeUndefined();
  });
});
