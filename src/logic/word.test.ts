import { describe, expect, it } from 'vitest';
import { WORDS, wordById } from './catalog';
import { L0_TOUCHES, makeWordRound, nextTarget, startWord, touchWord, wordLines } from './word';

const seq = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]; };

describe('ことばタッチ: errorless transitions', () => {
  it('a wrong card names itself and points to the answer, never a "no"', () => {
    const round = makeWordRound(2, [], seq(0.1, 0.5, 0.9, 0.3, 0.7));
    const target = round.target!;
    const wrong = round.cards.find((c) => c.id !== target.id)!;
    const [p1, r1] = touchWord(startWord(round), wrong.id);
    expect(r1).toEqual({ kind: 'teach', touched: wrong, target });
    expect(p1.done).toBe(false);
    expect(p1.hinted).toBe(true);
    expect(p1.faded).toEqual([]);
    const lines = wordLines(wrong);
    expect(lines.thatIs).toBe(`それは ${wrong.name} だね。`);
    expect(wordLines(target).here).toBe(`${target.name}は、こっち！`);
  });
  it('after two misses every other card fades, so the round always ends in success', () => {
    const round = makeWordRound(2, [], seq(0.2, 0.4, 0.6, 0.8));
    const target = round.target!;
    const wrongs = round.cards.filter((c) => c.id !== target.id);
    let [p] = touchWord(startWord(round), wrongs[0].id);
    [p] = touchWord(p, wrongs[1].id);
    expect(p.misses).toBe(2);
    expect(p.faded.sort()).toEqual(wrongs.map((w) => w.id).sort());
    expect(p.faded).not.toContain(target.id);
    // a faded card cannot be touched again
    expect(touchWord(p, wrongs[0].id)[1].kind).toBe('ignored');
    const [done, r] = touchWord(p, target.id);
    expect(done.done).toBe(true);
    expect(r).toEqual({ kind: 'correct', word: target, firstTry: false });
  });
  it('first-try success is reported as such', () => {
    const round = makeWordRound(1, [], seq(0.3, 0.6, 0.1));
    const [, r] = touchWord(startWord(round), round.target!.id);
    expect(r).toMatchObject({ kind: 'correct', firstTry: true });
  });
  it('L0 picture book: no question, every touch names, done after 4 different cards', () => {
    const round = makeWordRound(0, [], seq(0.5));
    expect(round.target).toBeUndefined();
    expect(round.cards).toHaveLength(4);
    let p = startWord(round);
    for (const [i, c] of round.cards.entries()) {
      const [n, r] = touchWord(p, c.id);
      expect(r).toEqual({ kind: 'name', word: c });
      p = n;
      expect(p.done).toBe(i + 1 >= L0_TOUCHES);
    }
  });
  it('levels: L1 two cards from different categories, L2 three, L3 same category', () => {
    for (let k = 0; k < 30; k++) {
      const r1 = makeWordRound(1, [], Math.random);
      expect(r1.cards).toHaveLength(2);
      expect(new Set(r1.cards.map((c) => c.cat)).size).toBe(2);
      const r2 = makeWordRound(2, [], Math.random);
      expect(r2.cards).toHaveLength(3);
      expect(new Set(r2.cards.map((c) => c.cat)).size).toBe(3);
      const r3 = makeWordRound(3, [], Math.random);
      expect(r3.cards).toHaveLength(3);
      expect(new Set(r3.cards.map((c) => c.cat)).size).toBe(1);
      for (const r of [r1, r2, r3]) expect(r.cards.map((c) => c.id)).toContain(r.target!.id);
    }
  });
  it('rotates through all 40 words before repeating', () => {
    const recent: string[] = [];
    for (let i = 0; i < 40; i++) recent.push(nextTarget(recent, Math.random).id);
    expect(new Set(recent).size).toBe(40);
    expect(nextTarget(recent, Math.random).id).toBe(recent[0]);
    expect(recent.every((id) => wordById(id))).toBe(true);
    expect(WORDS).toHaveLength(40);
  });
});
