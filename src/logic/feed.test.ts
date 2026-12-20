import { describe, expect, it } from 'vitest';
import { COUNT_WORDS, give, makeFeedRound, startFeed, shareBread, startSharing } from './feed';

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
