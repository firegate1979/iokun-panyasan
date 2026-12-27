import { describe, expect, it } from 'vitest';
import { COUNT_WORDS, give, makeFeedRound, nearestBun, nextSeat, pickTray, shareBread, shareDone, shareFirstTry, startFeed, startSharing, startTrays } from './feed';

describe('パンを どうぞ v2.1: the number has to be meant', () => {
  it('L1 one of two, L2 two of three or four, L3 three of four or five', () => {
    expect(makeFeedRound(1, 0)).toEqual({ level: 1, need: 1, plate: 2, mode: 'count' });
    expect(makeFeedRound(2, 0)).toEqual({ level: 2, need: 2, plate: 3, mode: 'count' });
    expect(makeFeedRound(2, 1)).toEqual({ level: 2, need: 2, plate: 4, mode: 'count' });
    expect(makeFeedRound(3, 0)).toEqual({ level: 3, need: 3, plate: 4, mode: 'count' });
    expect(makeFeedRound(3, 2)).toEqual({ level: 3, need: 3, plate: 5, mode: 'count' });
    for (const level of [1, 2, 3]) for (let r = 0; r < 8; r += 2) {
      const round = makeFeedRound(level, r);
      expect(round.plate, `L${level} has spare buns`).toBeGreaterThan(round.need);
    }
  });
  it('L3 odd rounds: pick the plate with just two or three among plates of one, two and three', () => {
    for (let r = 1; r < 12; r += 2) {
      const round = makeFeedRound(3, r, Math.random);
      expect(round.mode).toBe('trays');
      expect([...round.trays!].sort()).toEqual([1, 2, 3]);
      expect([2, 3]).toContain(round.need);
    }
    expect(new Set([1, 3, 5, 7].map(r => makeFeedRound(3, r).need))).toEqual(new Set([2, 3]));
  });
  it('a plate with another number is counted and offered again; two misses leave only the right one', () => {
    let p = startTrays({ level: 3, need: 2, plate: 3, mode: 'trays', trays: [3, 1, 2] });
    let r;
    [p, r] = pickTray(p, 0);
    expect(r).toEqual({ kind: 'other', count: 3 });
    expect(p.faded).toEqual([]);
    [p, r] = pickTray(p, 1);
    expect(p.faded).toEqual([0, 1]);
    expect(pickTray(p, 0)[1].kind).toBe('ignored');
    [p, r] = pickTray(p, 2);
    expect(r).toEqual({ kind: 'right', firstTry: false });
    expect(pickTray(startTrays({ level: 3, need: 3, plate: 3, mode: 'trays', trays: [1, 3, 2] }), 1)[1]).toEqual({ kind: 'right', firstTry: true });
  });
  it('counts each bun, then refuses extra buns (giving too many cannot happen)', () => {
    let p = startFeed(makeFeedRound(3, 0));
    const counts: number[] = [];
    for (let i = 0; i < 4; i++) {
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
  it('L4 alternates two each (four buns) and one each', () => {
    expect(makeFeedRound(4, 0)).toMatchObject({ mode: 'share', per: 2, need: 4 });
    expect(makeFeedRound(4, 1)).toMatchObject({ mode: 'share', per: 1, need: 2 });
  });
  it('L4 sharing: a friend who has enough only smiles (an extra tap), fair sharing is first try', () => {
    let s = startSharing(2);
    s = shareBread(s, 0); s = shareBread(s, 0);
    expect(s.given).toEqual([2, 0]);
    s = shareBread(s, 0);
    expect(s.extra).toBe(1);
    s = shareBread(shareBread(s, 1), 1);
    expect(shareDone(s)).toBe(true);
    expect(shareFirstTry(s)).toBe(false);
    expect(shareBread(s, 1)).toBe(s);
    let fair = startSharing(2);
    for (const seat of [1, 0, 0, 1]) fair = shareBread(fair, seat);
    expect(shareDone(fair) && shareFirstTry(fair)).toBe(true);
    const one = shareBread(shareBread(startSharing(1), 1), 0);
    expect(one.given).toEqual([1, 1]);
    expect(shareDone(one)).toBe(true);
  });
  it('names amounts in words, never numerals', () => {
    expect(COUNT_WORDS).toEqual(['ひとつ', 'ふたつ', 'みっつ', 'よっつ']);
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
  it('わけっこ: tapping the bread serves the friend with fewer buns', () => {
    expect(nextSeat(startSharing(1))).toBe(0);
    expect(nextSeat(shareBread(startSharing(1), 0))).toBe(1);
    expect(nextSeat(shareBread(startSharing(1), 1))).toBe(0);
    expect(nextSeat(shareBread(shareBread(startSharing(1), 1), 0))).toBeUndefined();
    let s = startSharing(2);
    const order: number[] = [];
    for (let i = 0; i < 4; i++) { const seat = nextSeat(s)!; order.push(seat); s = shareBread(s, seat); }
    expect(order).toEqual([0, 1, 0, 1]);
    expect(nextSeat(s)).toBeUndefined();
  });
});
