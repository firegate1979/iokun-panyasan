import { describe, expect, it } from 'vitest';
import { effectiveLevel, initialLevel, record, type LevelState } from './zpd';

const run = (state: LevelState, outs: [string, boolean][], kind: 'word' | 'feed' | 'peek' = 'word') =>
  outs.reduce((s, [day, firstTry]) => record(kind, s, { day, firstTry }), state);

describe('ZPD levels', () => {
  it('promotes from word L3 across days and returns from L4 after repeated help', () => {
    const promoted = Array.from({ length: 6 }, (_, i) => ({day: i < 3 ? '2026-12-19' : '2026-12-20', firstTry:true}))
      .reduce((z, result) => record('word', z, result), {level:3, hist:[]} as ReturnType<typeof initialLevel>);
    expect(promoted.level).toBe(4);
    const fallback = Array.from({ length: 4 }, () => ({day:'2026-12-20', firstTry:false}))
      .reduce((z, result) => record('word', z, result), promoted);
    expect(fallback.level).toBe(3);
  });
  it('starts at L1 (feed: one bun)', () => {
    expect(initialLevel('word').level).toBe(1);
    expect(initialLevel('feed').level).toBe(1);
    expect(initialLevel('peek').level).toBe(1);
  });
  it('does not rise on a single good day', () => {
    const s = run(initialLevel('word'), Array.from({ length: 8 }, () => ['d1', true] as [string, boolean]));
    expect(s.level).toBe(1);
  });
  it('rises after first-try successes on two different days', () => {
    const s = run(initialLevel('word'), [['d1', true], ['d1', true], ['d1', true], ['d2', true], ['d2', true], ['d2', true]]);
    expect(s.level).toBe(2);
    expect(s.hist).toEqual([]);
  });
  it('steps down when help was needed on most recent rounds, never below the minimum', () => {
    const s = run(initialLevel('word'), [['d1', false], ['d1', false], ['d1', true], ['d1', false]]);
    expect(s.level).toBe(0);
    const f = run(initialLevel('feed'), [['d1', false], ['d1', false], ['d1', false], ['d1', false]], 'feed');
    expect(f.level).toBe(1);
  });
  it('caps at the maximum', () => {
    let s: LevelState = { level: 4, hist: [] };
    s = run(s, Array.from({ length: 6 }, (_, i) => [`d${i % 2}`, true] as [string, boolean]));
    expect(s.level).toBe(4);
  });
  it('a fixed parent setting wins; feed step n is level n+1', () => {
    const st = { level: 2, hist: [] };
    expect(effectiveLevel('word', st, 'auto')).toBe(2);
    expect(effectiveLevel('word', st, 0)).toBe(0);
    expect(effectiveLevel('feed', st, 0)).toBe(1);
    expect(effectiveLevel('feed', st, 3)).toBe(4);
    expect(effectiveLevel('peek', st, 3)).toBe(3);
  });
});
