import { describe, expect, it } from 'vitest';
import { adaptiveBaseline, clampLevel, effectiveLevel, initialLevel, LEVEL_RANGE, raiseAll, record, type GameKind, type LevelState } from './zpd';

const run = (state: LevelState, outs: [string, boolean][], kind: GameKind = 'word') =>
  outs.reduce((s, [day, firstTry]) => record(kind, s, { day, firstTry }), state);
const KINDS = Object.keys(LEVEL_RANGE) as GameKind[];

describe('ZPD levels v2.1', () => {
  it('uses the visible levels when converting a legacy fixed setting to per-play adjustment', () => {
    const zpd = Object.fromEntries(KINDS.map(k => [k, initialLevel(k)])) as Record<GameKind, LevelState>;
    expect(adaptiveBaseline(zpd, 'auto')).toBe(zpd);
    expect(Object.fromEntries(Object.entries(adaptiveBaseline(zpd, 3)).map(([k, z]) => [k, z.level])))
      .toEqual({ word: 3, feed: 4, peek: 3, match: 3, wash: 3, bake: 3, ride: 3 });
  });
  it('starts at L1 (feed: one bun)', () => {
    for (const k of KINDS) expect(initialLevel(k).level).toBe(1);
  });
  it('rises the same day after four first-try successes in a row', () => {
    const s = run(initialLevel('feed'), [['d1', true], ['d1', true], ['d1', true], ['d1', true]], 'feed');
    expect(s).toEqual({ level: 2, hist: [] });
    const three = run(initialLevel('feed'), [['d1', true], ['d1', true], ['d1', true]], 'feed');
    expect(three.level).toBe(1);
  });
  it('rises after four of the last five, even with one stumble in between', () => {
    const s = run(initialLevel('match'), [['d1', true], ['d1', false], ['d1', true], ['d1', true], ['d1', true]], 'match');
    expect(s.level).toBe(2);
  });
  it('climbs from L2 to L4 in one sitting of eight good rounds', () => {
    const s = run({ level: 2, hist: [] }, Array.from({ length: 8 }, () => ['d1', true] as [string, boolean]), 'feed');
    expect(s.level).toBe(4);
  });
  it('a little trying does not step down; four misses of five does', () => {
    const tried = run({ level: 3, hist: [] }, [['d1', false], ['d1', false], ['d1', true], ['d1', false]]);
    expect(tried.level).toBe(3);
    const down = run({ level: 3, hist: [] }, [['d1', false], ['d1', false], ['d1', true], ['d1', false], ['d1', false]]);
    expect(down.level).toBe(2);
    const f = run(initialLevel('feed'), Array.from({ length: 6 }, () => ['d1', false] as [string, boolean]), 'feed');
    expect(f.level).toBe(1);
  });
  it('never gets stuck at L0: two finished rounds there bring L1 back', () => {
    for (const k of ['word', 'peek', 'wash', 'bake', 'ride'] as const) {
      const zero = run(initialLevel(k), Array.from({ length: 5 }, () => ['d1', false] as [string, boolean]), k);
      expect(zero.level, k).toBe(0);
      expect(run(zero, [['d1', true]], k).level, k).toBe(0);
      expect(run(zero, [['d1', true], ['d1', true]], k), k).toEqual({ level: 1, hist: [] });
      expect(run(zero, [['d1', false], ['d1', false]], k).level, k).toBe(1);
    }
  });
  it.each(KINDS)('%s caps automatic progression at L4 and can step down', kind => {
    const successes = Array.from({ length: 4 }, () => ['d1', true] as [string, boolean]);
    const misses = Array.from({ length: 5 }, () => ['d1', false] as [string, boolean]);
    const four = run({ level: 3, hist: [] }, [...successes, ...successes], kind);
    expect(four.level).toBe(4);
    const maximum = ['feed', 'match'].includes(kind) ? 6 : 5;
    const top = run({ level: maximum, hist: [] }, successes, kind);
    expect(top.level).toBe(maximum);
    expect(run(top, misses, kind).level).toBe(maximum - 1);
  });
  it('a fixed parent setting wins; feed step n is level n+1', () => {
    const st = { level: 2, hist: [] };
    expect(effectiveLevel('word', st, 'auto')).toBe(2);
    expect(effectiveLevel('word', st, 0)).toBe(0);
    expect(effectiveLevel('feed', st, 0)).toBe(1);
    expect(effectiveLevel('feed', st, 3)).toBe(4);
    expect(effectiveLevel('peek', st, 3)).toBe(3);
  });
  it('parent presets raise every play to a floor and keep higher levels', () => {
    const zpd = Object.fromEntries(KINDS.map(k => [k, { level: k === 'peek' ? 4 : k === 'feed' ? 1 : 0, hist: [{ day: 'd', firstTry: false }] }])) as Record<GameKind, LevelState>;
    const step = raiseAll(zpd, 2);
    for (const k of KINDS) expect(step[k].level, k).toBe(k === 'peek' ? 4 : 2);
    expect(step.peek).toBe(zpd.peek);
    expect(step.word.hist).toEqual([]);
    const big = raiseAll(zpd, 3);
    for (const k of KINDS) expect(big[k].level, k).toBe(k === 'peek' ? 4 : 3);
    expect(clampLevel('feed', 0)).toBe(1);
    expect(clampLevel('match', 9)).toBe(6);
  });
});
