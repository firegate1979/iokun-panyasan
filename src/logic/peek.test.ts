import { describe, expect, it } from 'vitest';
import { makePeekRound, slotsAfterSwap, startPeek, touchSpot } from './peek';

describe('いない いない ばあ', () => {
  it('L0 one cloth, L1 two bushes, L2 three, L3 two friends hide and one is named', () => {
    expect(makePeekRound(0, ['rabbit'], Math.random).spots).toBe(1);
    expect(makePeekRound(1, ['rabbit'], Math.random).spots).toBe(2);
    expect(makePeekRound(2, ['rabbit'], Math.random).spots).toBe(3);
    for (let i = 0; i < 20; i++) {
      const r = makePeekRound(3, ['rabbit', 'chick', 'frog'], Math.random);
      expect(r.spots).toBe(3);
      expect(Object.keys(r.hidden)).toHaveLength(2);
      expect(r.hidden[r.targetSpot]).toBe(r.target);
      expect(new Set(Object.values(r.hidden)).size).toBe(2);
    }
  });
  it('an empty bush gives a butterfly and peeks the ears; two misses fade the rest', () => {
    const round = { level: 2, spots: 3, hidden: { 2: 'rabbit' }, target: 'rabbit', targetSpot: 2 };
    let [p, r] = touchSpot(startPeek(round), 0);
    expect(r.kind).toBe('butterfly');
    expect(p.peeking).toBe(true);
    [p, r] = touchSpot(p, 1);
    expect(p.faded).toEqual([0, 1]);
    expect(touchSpot(p, 0)[1].kind).toBe('ignored');
    [p, r] = touchSpot(p, 2);
    expect(r).toEqual({ kind: 'found', friend: 'rabbit', firstTry: false });
    expect(p.done).toBe(true);
  });
  it('L3: touching the other friend says hello instead of "wrong"', () => {
    const round = { level: 3, spots: 3, hidden: { 0: 'chick', 1: 'rabbit' }, target: 'rabbit', targetSpot: 1 };
    const [, r] = touchSpot(startPeek(round), 0);
    expect(r).toEqual({ kind: 'other', friend: 'chick' });
  });
  it('L4: three places, one friend, and the friend’s place swaps once with another (it stays the answer)', () => {
    for (let i = 0; i < 30; i++) {
      const r = makePeekRound(4, ['rabbit', 'chick'], Math.random);
      expect(r.spots).toBe(3);
      expect(Object.keys(r.hidden)).toEqual([String(r.targetSpot)]);
      expect(r.swap![0]).toBe(r.targetSpot);
      expect(r.swap![1]).not.toBe(r.targetSpot);
      const slots = slotsAfterSwap(r);
      expect([...slots].sort()).toEqual([0, 1, 2]);
      expect(slots[r.targetSpot]).toBe(r.swap![1]);
      expect(touchSpot(startPeek(r), r.targetSpot)[1]).toMatchObject({ kind: 'found', firstTry: true });
    }
    expect(makePeekRound(3, ['rabbit', 'chick'], Math.random).swap).toBeUndefined();
  });
});
