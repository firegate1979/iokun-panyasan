import { describe, expect, it } from 'vitest';
import { TouchGuard } from './guard';

describe('toddler touch guard', () => {
  const down = (g: TouchGuard, id: number, now: number, x = 100) => g.down(id, x, 300, 390, 844, now);

  it('a single interior touch confirms, even right after a rejected palm', () => {
    const g = new TouchGuard();
    down(g, 1, 0);
    down(g, 2, 5);
    g.up(1, 10);
    g.up(2, 15);
    expect(g.blocksClick(1, 15)).toBe(true);
    expect(g.blocksClick(2, 15)).toBe(true);
    down(g, 3, 20);
    g.up(3, 25);
    expect(g.canConfirm(3)).toBe(true);
  });

  it('ignores a resting thumb at the edge or inside the screen', () => {
    const g = new TouchGuard();
    down(g, 1, 0, 10);
    down(g, 2, 5, 32);
    down(g, 3, 200);
    g.up(3, 240);
    g.up(1, 250);
    expect(g.canConfirm(3)).toBe(true);
    expect(g.canConfirm(1)).toBe(false);
  });

  it('does not confirm a cancelled pointer', () => {
    const g = new TouchGuard();
    down(g, 1, 0);
    g.up(1, 40, 100, 300, true);
    expect(g.canConfirm(1)).toBe(false);
  });

  it('claims each answered press and leaves unrelated clicks alone', () => {
    const g = new TouchGuard();
    down(g, 1, 0);
    g.claimPress(1);
    down(g, 2, 200, 200);
    g.claimPress(2);
    down(g, 3, 400);
    g.up(2, 410, 200, 300);
    g.up(1, 420, 100, 300);
    g.up(3, 430, 220, 320);
    expect(g.blocksClick(1, 435)).toBe(true);
    expect(g.blocksClick(2, 435)).toBe(true);
    expect(g.blocksClick(3, 435)).toBe(false);
    expect(g.blocksClick(undefined, 435, 200, 300)).toBe(true);
    expect(g.blocksClick(undefined, 435, 220, 320)).toBe(false);
    expect(g.blocksClick(1, 871)).toBe(false);
  });

  it('drops missing releases on a fresh primary sequence, by TTL and on reset', () => {
    const g = new TouchGuard();
    g.down(1, 100, 300, 390, 844, 0, 'touch', true);
    g.claimPress(1);
    g.down(2, 200, 300, 390, 844, 5, 'touch', true);
    g.up(2, 10);
    expect(g.canConfirm(2)).toBe(true);
    g.up(1, 15);
    expect(g.blocksClick(1, 20)).toBe(false);
    down(g, 3, 25);
    g.claimPress(3);
    down(g, 4, 10_999);
    g.up(3, 11_000);
    expect(g.blocksClick(3, 11_001)).toBe(false);
    g.reset();
    expect(g.canConfirm(2)).toBe(false);
  });
});
