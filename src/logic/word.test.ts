import { describe, expect, it } from 'vitest';
import { WORDS, wordById } from './catalog';
import { HARD_CATEGORIES, L0_TOUCHES, makeWordRound, nextTarget, startWord, touchWord, TWO_WORD_PHRASES } from './word';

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
  it('levels: L1 two cards from different categories, L2 three, L3 four of the same category', () => {
    for (let k = 0; k < 30; k++) {
      const r1 = makeWordRound(1, [], Math.random);
      expect(r1.cards).toHaveLength(2);
      expect(new Set(r1.cards.map((c) => c.cat)).size).toBe(2);
      const r2 = makeWordRound(2, [], Math.random);
      expect(r2.cards).toHaveLength(3);
      expect(new Set(r2.cards.map((c) => c.cat)).size).toBe(3);
      const r3 = makeWordRound(3, [], Math.random);
      expect(r3.cards).toHaveLength(4);
      expect(new Set(r3.cards.map((c) => c.cat)).size).toBe(1);
      expect(new Set(r3.cards.map((c) => c.id)).size).toBe(4);
      for (const r of [r1, r2, r3]) expect(r.cards.map((c) => c.id)).toContain(r.target!.id);
    }
  });
  it('L4 requires both parts of a prompt (all four combinations) and guides later guesses to the target', () => {
    const round = makeWordRound(4, ['w_eat', 'w_bread', 'w_apple'], () => 0);
    expect(round.level).toBe(4);
    expect(round.phrase?.id).toBe('car');
    expect(round.cards.map(w => w.name).sort()).toEqual(['あおい くるま', 'あおい ふね', 'あかい くるま', 'あかい ふね'].sort());
    let p = startWord(round);
    const wrongs = round.cards.filter(w => w !== round.target);
    [p] = touchWord(p, wrongs[0].id);
    [p] = touchWord(p, wrongs[1].id);
    expect(p.faded).toHaveLength(3);
    const [end, result] = touchWord(p, round.target!.id);
    expect(end.done).toBe(true);
    expect(result).toMatchObject({kind:'correct',firstTry:false});
  });
  it('L4 always plays as L4 (no familiar-word gate) and mixes prompts with four look-alikes', () => {
    const recent: string[] = [];
    let phrases = 0, lookAlikes = 0;
    for (let i = 0; i < 40; i++) {
      const r = makeWordRound(4, recent, Math.random, undefined, new Set());
      expect(r.level).toBe(4);
      expect(r.cards).toHaveLength(4);
      if (r.phrase) { phrases++; recent.push(...r.phrase.words); } else {
        lookAlikes++;
        expect(HARD_CATEGORIES).toContain(r.target!.cat);
        expect(new Set(r.cards.map(c => c.cat)).size).toBe(1);
        recent.push(r.target!.id);
      }
    }
    expect(phrases).toBeGreaterThan(8);
    expect(lookAlikes).toBeGreaterThan(8);
    expect(TWO_WORD_PHRASES.every(p => p.cards.length === 4)).toBe(true);
  });
  it('rotates through all 120 words before repeating', () => {
    const recent: string[] = [];
    for (let i = 0; i < WORDS.length; i++) recent.push(nextTarget(recent, Math.random).id);
    expect(new Set(recent).size).toBe(120);
    expect(nextTarget(recent, Math.random).id).toBe(recent[0]);
    expect(recent.every((id) => wordById(id))).toBe(true);
    expect(WORDS).toHaveLength(120);
  });
});
