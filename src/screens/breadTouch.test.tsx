// @vitest-environment jsdom
// v2.0.1: bread answers the very first touch — mid-flight, on the plate rim, with a
// hand resting on the edge, or when the finger slips away.
import { act, createElement, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const said: string[][] = [];
vi.mock('../audio/sound', () => ({
  sound: {
    unlock: vi.fn(), effect: vi.fn(), buzz: vi.fn(), prefetch: vi.fn(), hush: vi.fn(),
    say: vi.fn((steps: readonly unknown[]) => {
      said.push(steps.filter((s): s is string => typeof s === 'string'));
      return Promise.resolve(true);
    }),
  },
}));

const { FeedGame } = await import('./FeedGame');
const { Tap } = await import('../ui/Tap');
const { guard } = await import('../input/guard');

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  vi.useFakeTimers();
  said.length = 0;
  guard.reset();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  guard.reset();
  vi.useRealTimers();
});

const render = (el: ReactElement) => act(() => root.render(el));

/** A finger landing (pointerdown) — the guard sees it first, as in the app. */
function touch(el: Element, x: number, y: number, id = 1, primary = true) {
  guard.down(id, x, y, window.innerWidth, window.innerHeight);
  const e = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: x, clientY: y });
  Object.assign(e, { pointerId: id, isPrimary: primary, pointerType: 'touch' });
  act(() => { el.dispatchEvent(e); });
}
function lift(el: Element, x: number, y: number, id = 1) {
  guard.up(id, performance.now());
  const e = new MouseEvent('pointerup', { bubbles: true, cancelable: true, clientX: x, clientY: y });
  Object.assign(e, { pointerId: id, isPrimary: true, pointerType: 'touch' });
  act(() => { el.dispatchEvent(e); });
}
const bun = (i: number) => host.querySelector<HTMLElement>(`[data-bun="${i}"]`)!;
const counts = () => said.flat().filter(s => /^feed\.count\d$/.test(s));

/** Lay the three buns out like a phone (two on top, one below). */
function layout() {
  const spots = [[20, 400], [200, 400], [110, 580]];
  spots.forEach(([x, y], i) => {
    bun(i).getBoundingClientRect = () => ({ left: x, top: y, width: 168, height: 168, right: x + 168, bottom: y + 168, x, y, toJSON() {} }) as DOMRect;
  });
}

describe('パンを どうぞ: no busy time, no dead touch', () => {
  it('three quick touches while buns are still flying all go, and are counted in order', async () => {
    const onRound = vi.fn();
    render(createElement(FeedGame, { level: 3, eater: 'bear', first: true, assist: false, onRound }));
    layout();
    // the opening words are still playing: the very first touch works anyway
    for (let i = 0; i < 3; i++) {
      touch(bun(i), 100 + i * 90, 480);
      expect(bun(i).classList.contains('gone'), `bun ${i} flies at once`).toBe(true);
      await act(() => vi.advanceTimersByTimeAsync(150));
    }
    await act(() => vi.advanceTimersByTimeAsync(9000));
    expect(counts()).toEqual(['feed.count1', 'feed.count2', 'feed.count3']);
    expect(host.querySelectorAll('.wish i.on')).toHaveLength(3);
    expect(onRound).toHaveBeenCalledWith({ count: 3 });
  });

  it('a slap on the plate rim or between buns sends the nearest bun still there', async () => {
    render(createElement(FeedGame, { level: 3, eater: 'bear', first: false, assist: false, onRound: vi.fn() }));
    layout();
    const plate = host.querySelector<HTMLElement>('[data-testid=plate]')!;
    touch(plate, 40, 740); // bottom-left rim, far from any bun's middle
    expect(bun(2).classList.contains('gone')).toBe(true);
    lift(plate, 40, 740);
    await act(() => vi.advanceTimersByTimeAsync(150));
    touch(plate, 200, 450, 2); // the gap between the two top buns, a little to the right
    expect(bun(1).classList.contains('gone')).toBe(true);
    lift(plate, 200, 450, 2);
    await act(() => vi.advanceTimersByTimeAsync(150));
    touch(plate, 300, 700, 3); // nowhere near the last bun: it still goes
    expect(bun(0).classList.contains('gone')).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(9000));
    expect(counts()).toEqual(['feed.count1', 'feed.count2', 'feed.count3']);
  });

  it('a hand resting on the screen edge does not block the next finger (not the primary pointer)', () => {
    render(createElement(FeedGame, { level: 2, eater: 'rabbit', first: false, assist: false, onRound: vi.fn() }));
    guard.down(9, 3, 300, window.innerWidth, window.innerHeight); // thumb on the edge
    touch(bun(0), 300, 400, 10, false);
    expect(bun(0).classList.contains('gone')).toBe(true);
  });

  it('a press that starts on the screen edge itself is ignored', () => {
    render(createElement(FeedGame, { level: 1, eater: 'rabbit', first: false, assist: false, onRound: vi.fn() }));
    touch(bun(0), 4, 400);
    expect(bun(0).classList.contains('gone')).toBe(false);
  });

  it('a bun is eaten once: a palm (several contacts at once) is one touch', async () => {
    const onRound = vi.fn();
    render(createElement(FeedGame, { level: 2, eater: 'bear', first: false, assist: false, onRound }));
    touch(bun(0), 300, 400, 1);
    touch(bun(0), 310, 410, 2);
    touch(bun(1), 330, 420, 3);
    await act(() => vi.advanceTimersByTimeAsync(4000));
    expect(host.querySelectorAll('.wish i.on')).toHaveLength(1);
    expect(onRound).not.toHaveBeenCalled();
  });

  it('わけっこ: the shared bread itself serves the friends in turn', async () => {
    const onRound = vi.fn();
    render(createElement(FeedGame, { level: 4, eater: 'bear', first: false, assist: false, onRound }));
    const tray = host.querySelector<HTMLElement>('[data-testid=share-bread]')!;
    touch(tray, 300, 500, 1);
    lift(tray, 300, 500, 1);
    expect(host.querySelectorAll('[data-served=true]')).toHaveLength(1);
    touch(tray, 300, 500, 2);
    lift(tray, 300, 500, 2);
    expect(host.querySelectorAll('[data-served=true]')).toHaveLength(2);
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(onRound).toHaveBeenCalled();
  });
});

describe('<Tap instant>: play objects answer on touch-down', () => {
  it('fires on the landing finger, keeps firing if it slips away, and never twice for one press', () => {
    const onTap = vi.fn();
    render(createElement(Tap, { instant: true, label: 'ぱん', onTap, children: 'x' }));
    const btn = host.querySelector('button')!;
    touch(btn, 300, 300, 1, false);
    expect(onTap).toHaveBeenCalledTimes(1);
    // the finger slides far off and lifts there (pointer capture keeps it ours); the click is the same press
    lift(btn, 600, 100, 1);
    act(() => { btn.click(); });
    expect(onTap).toHaveBeenCalledTimes(1);
    // a palm on the same object while it is pressed is the same press
    touch(btn, 300, 300, 2);
    touch(btn, 320, 330, 3);
    expect(onTap).toHaveBeenCalledTimes(2);
  });

  it('ordinary buttons (exits) still wait for the release', () => {
    const onTap = vi.fn();
    render(createElement(Tap, { label: 'もどる', onTap, children: 'x' }));
    const btn = host.querySelector('button')!;
    touch(btn, 300, 300);
    expect(onTap).not.toHaveBeenCalled();
    lift(btn, 300, 300);
    act(() => { btn.click(); });
    expect(onTap).toHaveBeenCalledTimes(1);
  });
});
