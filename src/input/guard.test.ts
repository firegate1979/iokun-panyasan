import { describe, expect, it } from 'vitest';
import { EDGE_PX, TouchGuard } from './guard';

const W = 390;
const H = 844;

describe('toddler touch guard', () => {
  it('a single finger released inside the screen confirms', () => {
    const g = new TouchGuard();
    g.down(1, 200, 400, W, H);
    g.up(1, 100);
    expect(g.allow(100)).toBe(true);
  });
  it('two fingers or a palm: nothing is confirmed, even after one finger lifts', () => {
    const g = new TouchGuard();
    g.down(1, 200, 400, W, H);
    g.down(2, 260, 480, W, H);
    expect(g.held).toBe(true);
    g.up(1, 100);
    expect(g.allow(100)).toBe(false);
    g.up(2, 120);
    expect(g.allow(120)).toBe(false);
    // the next clean single touch works again after the settle time
    g.down(3, 200, 400, W, H);
    g.up(3, 400);
    expect(g.allow(400)).toBe(true);
  });
  it(`presses that start within ${EDGE_PX}px of an edge are ignored`, () => {
    const g = new TouchGuard();
    for (const [x, y] of [[5, 400], [W - 5, 400], [200, 10], [200, H - 12]]) {
      g.down(1, x, y, W, H);
      g.up(1, 0);
      expect(g.allow(0)).toBe(false);
    }
    g.down(1, EDGE_PX + 1, EDGE_PX + 1, W, H);
    g.up(1, 0);
    expect(g.allow(0)).toBe(true);
  });
  it('a cancelled pointer (scroll, system gesture) never confirms', () => {
    const g = new TouchGuard();
    g.down(1, 200, 400, W, H);
    g.cancel(1, 0);
    expect(g.allow(0)).toBe(false);
  });
});
