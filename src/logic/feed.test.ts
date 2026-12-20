import { describe, expect, it } from 'vitest';
import { COUNT_WORDS, give, makeFeedRound, nearestBun, nextSeat, startFeed, shareBread, startSharing } from './feed';

describe('パンを どうぞ: one tap = one bun = one count, stops by itself', () => {
  it.each([[1, 1, 1], [2, 2, 2], [3, 3, 3], [4, 2, 2]])('level %i asks for %i with %i on the plate', (level, need, plate) => {
    expect(makeFeedRound(level)).toEqual({ level, need, plate });
  });
  it('counts each bun, then refuses extra buns (giving too many cannot happen)', () => {
    let p = startFeed(makeFeedRound(3));
    const counts: number[] = [];
    for (let i = 0; i < 3; i++) {
      const [n, r] = give(p);
      p = n;
      if (r.kind === 'eat') counts.push(r.count);
    }
    expect(counts).toEqual([1, 2, 3]);
    expect(p.done).toBe(true);
    const [same, extra] = give(p);
    expect(extra.kind).toBe('ignored');
    expect(same.eaten).toBe(3);
  });
  it('L4 shares one bread per friend in either order and cannot double serve', () => {
    const first = shareBread(startSharing, 1);
    expect(first).toEqual({ served: [1], helped: false });
    const repeat = shareBread(first, 1);
    expect(repeat).toEqual({ served: [1], helped: true });
    const complete = shareBread(repeat, 0);
    expect(complete.served).toEqual([1, 0]);
    expect(shareBread(complete, 0)).toBe(complete);
    expect(shareBread(shareBread(startSharing, 0), 1).served).toEqual([0, 1]);
  });
  it('names amounts in words, never numerals', () => {
    expect(COUNT_WORDS).toEqual(['ひとつ', 'ふたつ', 'みっつ']);
  });
});

describe('v2.0.1: a touch anywhere on the plate means the nearest bun still there', () => {
  const centers = [{ x: 100, y: 300 }, { x: 250, y: 300 }, { x: 175, y: 460 }];
  it('the touched bun itself, a rim slap below it, and the gap between two buns', () => {
    expect(nearestBun(centers, [true, true, true], 100, 300)).toBe(0);
    expect(nearestBun(centers, [true, true, true], 60, 390)).toBe(0); // rim, bottom-left of bun 0
    expect(nearestBun(centers, [true, true, true], 178, 300)).toBe(1); // a hair right of the gap
    expect(nearestBun(centers, [true, true, true], 175, 560)).toBe(2);
  });
  it('a bun already flying is skipped; nothing left means no bun', () => {
    expect(nearestBun(centers, [false, true, true], 100, 300)).toBe(1);
    expect(nearestBun(centers, [false, false, true], 100, 300)).toBe(2);
    expect(nearestBun(centers, [false, false, false], 100, 300)).toBeUndefined();
  });
  it('わけっこ: tapping the bread serves the friend still waiting, one action each', () => {
    expect(nextSeat(startSharing)).toBe(0);
    expect(nextSeat(shareBread(startSharing, 0))).toBe(1);
    expect(nextSeat(shareBread(startSharing, 1))).toBe(0);
    expect(nextSeat(shareBread(shareBread(startSharing, 1), 0))).toBeUndefined();
  });
});
