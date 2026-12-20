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

describe('v2.0.1: a resting hand and instant play objects', () => {
  it('a thumb resting on the screen edge never voids the other finger', () => {
    const g = new TouchGuard();
    g.down(1, 4, 400, W, H); // the holding hand
    g.down(2, 200, 400, W, H); // the tap
    expect(g.held).toBe(false);
    g.up(2, 50);
    expect(g.allow(50)).toBe(true);
  });
  it('two fingers inside the screen are still a palm', () => {
    const g = new TouchGuard();
    g.down(1, 4, 400, W, H);
    g.down(2, 200, 400, W, H);
    g.down(3, 240, 450, W, H);
    expect(g.held).toBe(true);
    g.up(3, 10);
    g.up(2, 20);
    expect(g.allow(20)).toBe(false);
  });
  it('the click after an instant press belongs only to the object that answered', () => {
    const g = new TouchGuard();
    const bread = { contains: (n: unknown) => n === crumb || n === bread, isConnected: true } as unknown as Element;
    const crumb = { name: 'crumb' } as unknown as EventTarget;
    const other = { name: 'other' } as unknown as EventTarget;
    g.down(7, 200, 400, W, H);
    g.claimPress(bread, 7);
    g.up(7, 100);
    expect(g.swallows(crumb, 120)).toBe(false); // its own click: the object dedupes it
    expect(g.swallows(other, 120)).toBe(true); // the screen changed under the finger: no ghost tap
    expect(g.swallows(other, 100 + 451)).toBe(false); // later clicks are untouched
  });
  it('a new press releases the claim, and a vanished object cannot keep it', () => {
    const g = new TouchGuard();
    const gone = { contains: () => true, isConnected: false } as unknown as Element;
    const target = { name: 'target' } as unknown as EventTarget;
    g.down(1, 200, 400, W, H);
    g.claimPress(gone, 1);
    expect(g.swallows(target, 10)).toBe(true);
    g.up(1, 20);
    g.down(2, 100, 300, W, H);
    expect(g.swallows(target, 30)).toBe(false);
  });
});
