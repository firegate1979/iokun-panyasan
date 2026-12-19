import { describe, expect, it } from 'vitest';
import { STARTERS } from '../characters';
import { decosUnlocked, friendsUnlocked, prizeAt, PRIZES, prizeLine } from './gacha';

describe('見える カプセル', () => {
  it('fixed order, no duplicates, no starter repeated, then a parade', () => {
    const ids = PRIZES.map((p) => (p.type === 'parade' ? 'parade' : p.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of PRIZES) if (p.type === 'friend') expect(STARTERS).not.toContain(p.id);
    expect(prizeAt(0)).toEqual(PRIZES[0]);
    expect(prizeAt(PRIZES.length)).toEqual({ type: 'parade' });
    expect(prizeAt(999)).toEqual({ type: 'parade' });
  });
  it('every friend of the first wave (10 animals + robot) is reachable', () => {
    const all = new Set([...STARTERS, ...friendsUnlocked(PRIZES.length)]);
    for (const id of ['bear', 'rabbit', 'elephant', 'chick', 'frog', 'penguin', 'fox', 'pig', 'mouse', 'lion', 'robot']) expect(all.has(id as never)).toBe(true);
    expect(decosUnlocked(PRIZES.length)).toHaveLength(6);
  });
  it('the window shows exactly what comes out', () => {
    for (let i = 0; i < PRIZES.length; i++) expect(prizeAt(i)).toBe(PRIZES[i]);
    expect(prizeLine(PRIZES[0])).toBe('ぽん！ ぺんが ひろばに やってきた！');
  });
});
