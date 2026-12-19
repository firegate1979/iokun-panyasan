import { describe, expect, it } from 'vitest';
import { feedLines, give, makeFeedRound, startFeed } from './feed';

describe('パンを どうぞ: one tap = one bun = one count, stops by itself', () => {
  it.each([[1, 1, 1], [2, 2, 2], [3, 3, 3], [4, 2, 3]])('level %i asks for %i with %i on the plate', (level, need, plate) => {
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
  it('L4: three on the plate, two asked; one is left for next time', () => {
    let p = startFeed(makeFeedRound(4));
    let last;
    for (let i = 0; i < 5; i++) [p, last] = give(p);
    expect(p.eaten).toBe(2);
    expect(last!.kind).toBe('ignored');
    const [, full] = give(startFeed({ ...makeFeedRound(4), }));
    expect(full).toMatchObject({ kind: 'eat', count: 1, full: false });
    let q = startFeed(makeFeedRound(4));
    [q] = give(q);
    const [, end] = give(q);
    expect(end).toEqual({ kind: 'eat', count: 2, full: true, leftover: 1 });
  });
  it('speaks counts as いーち・にーい・さーん and never numerals', () => {
    expect([1, 2, 3].map(feedLines.count)).toEqual(['ぱくっ、いーち！', 'ぱくっ、にーい！', 'ぱくっ、さーん！']);
    expect(feedLines.ask(2)).toBe('ぱんを ふたつ どうぞ！');
    expect(Object.values(feedLines).filter((v) => typeof v === 'string').join('')).not.toMatch(/[0-9０-９]/);
  });
});
