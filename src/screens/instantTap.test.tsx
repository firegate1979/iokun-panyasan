// @vitest-environment jsdom
// v2.4: no dead touches during narration across WordGame, PeekGame, Gacha, TrayFeed, ErrandCards, BakeOlder.
import { act, createElement, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type PendingSay = { steps: string[]; resolve: (v: boolean) => void };
const pending: PendingSay[] = [];
const said: string[][] = [];
const effects: string[] = [];
let running = true;

vi.mock('../audio/sound', () => ({
  sound: {
    get running() { return running; },
    unlock: vi.fn(),
    effect: vi.fn((e: string) => { effects.push(e); }),
    buzz: vi.fn(),
    prefetch: vi.fn(),
    hush: vi.fn(),
    say: vi.fn((steps: readonly unknown[]) => {
      const ids = steps.filter((s): s is string => typeof s === 'string');
      said.push(ids);
      return new Promise<boolean>((resolve) => {
        pending.push({ steps: ids, resolve });
      });
    }),
  },
}));

const { WordGame } = await import('./WordGame');
const { PeekGame } = await import('./PeekGame');
const { Gacha } = await import('./Gacha');
const { FeedGame } = await import('./FeedGame');
const { WordOlder, BakeOlder } = await import('./OlderSteps');
const { guard } = await import('../input/guard');

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  vi.useFakeTimers();
  pending.length = 0;
  said.length = 0;
  effects.length = 0;
  running = true;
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

function touch(el: Element, x = 300, y = 400, id = 1) {
  guard.down(id, x, y, window.innerWidth, window.innerHeight);
  const e = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: x, clientY: y });
  Object.assign(e, { pointerId: id, isPrimary: true, pointerType: 'touch' });
  act(() => { el.dispatchEvent(e); });
}
function lift(el: Element, x = 300, y = 400, id = 1) {
  guard.up(id, performance.now());
  const e = new MouseEvent('pointerup', { bubbles: true, cancelable: true, clientX: x, clientY: y });
  Object.assign(e, { pointerId: id, isPrimary: true, pointerType: 'touch' });
  act(() => { el.dispatchEvent(e); });
}

async function flushAll(ms = 2500) {
  const step = 100;
  for (let elapsed = 0; elapsed <= ms; elapsed += step) {
    while (pending.length) pending.shift()!.resolve(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(step);
    });
  }
  while (pending.length) pending.shift()!.resolve(true);
}

describe('v2.4 instant response during narration', () => {
  it('WordGame: tapping the wrong card during intro skips intro, bounces, asks now, and does NOT count a miss', async () => {
    const onRound = vi.fn();
    render(createElement(WordGame, { level: 1, recent: [], first: true, assist: false, onRound }));
    expect(said[0]).toEqual(['intro.word']);

    const wrong = host.querySelector<HTMLElement>('.card:not([data-target])')!;
    const target = host.querySelector<HTMLElement>('.card[data-target]')!;
    // Tap wrong card while intro.word has NOT resolved yet
    touch(wrong, 100, 300, 1);
    expect(wrong.classList.contains('wobble')).toBe(true);
    expect(effects).toContain('puni');
    // Immediately skips to ask
    expect(said.length).toBeGreaterThanOrEqual(2);
    expect(said[1][0]).toMatch(/\.ask\d+$/);

    // Now tap the target card WHILE ask is still playing (unresolved)
    touch(target, 200, 300, 2);
    expect(target.classList.contains('win')).toBe(true);
    await flushAll(2500);
    expect(onRound).toHaveBeenCalledTimes(1);
    expect(onRound.mock.calls[0][0].firstTry).toBe(true);
  });

  it('WordGame: tapping the target card during intro immediately wins', async () => {
    const onRound = vi.fn();
    render(createElement(WordGame, { level: 1, recent: [], first: true, assist: false, onRound }));
    const target = host.querySelector<HTMLElement>('.card[data-target]')!;
    touch(target, 200, 300, 1);
    expect(target.classList.contains('win')).toBe(true);
    await flushAll(2500);
    expect(onRound).toHaveBeenCalledTimes(1);
    expect(onRound.mock.calls[0][0].firstTry).toBe(true);
  });

  it('WordGame: tapping another card during teach narration is never blocked', async () => {
    const onRound = vi.fn();
    render(createElement(WordGame, { level: 2, recent: [], first: false, assist: false, onRound }));
    const wrong = host.querySelector<HTMLElement>('.card:not([data-target])')!;
    const target = host.querySelector<HTMLElement>('.card[data-target]')!;
    // First wrong tap starts teach narration (left unresolved!)
    touch(wrong, 100, 300, 1);
    expect(wrong.classList.contains('wobble')).toBe(true);
    // Immediately tap target while teach narration is still pending
    touch(target, 200, 300, 2);
    expect(target.classList.contains('win')).toBe(true);
    await flushAll(2500);
    expect(onRound).toHaveBeenCalledTimes(1);
    expect(onRound.mock.calls[0][0].firstTry).toBe(false);
  });

  it('PeekGame L0: opens immediately after cloth hides without waiting for intro or where narration', async () => {
    const onRound = vi.fn();
    render(createElement(PeekGame, { level: 0, friends: ['bear'], first: true, assist: false, onRound }));
    const spot = host.querySelector<HTMLElement>('[data-spot="0"]')!;
    // While hiding animation is in progress, tapping rustles instead of being dead
    touch(spot, 200, 300, 1);
    lift(spot, 200, 300, 1);
    expect(spot.classList.contains('wobble')).toBe(true);
    expect(effects).toContain('puni');

    // After the brief 350ms cloth drop (narration STILL unresolved!), tapping opens it
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    touch(spot, 200, 300, 2);
    lift(spot, 200, 300, 2);
    await flushAll(4000);
    expect(onRound).toHaveBeenCalledTimes(1);
  });

  it('PeekGame L1: wrong-bush narration does not lock the target bush', async () => {
    const onRound = vi.fn();
    render(createElement(PeekGame, { level: 1, friends: ['bear', 'rabbit'], first: false, assist: false, onRound }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700);
    });
    const wrong = host.querySelector<HTMLElement>('.hide-spot:not([data-target])')!;
    const target = host.querySelector<HTMLElement>('.hide-spot[data-target]')!;
    // Tap wrong bush — butterfly/other narration stays pending (unresolved!)
    touch(wrong, 100, 300, 1);
    expect(wrong.classList.contains('wobble')).toBe(true);
    // Immediately tap target bush without waiting for narration
    touch(target, 300, 300, 2);
    await flushAll(3000);
    expect(onRound).toHaveBeenCalledTimes(1);
    expect(onRound.mock.calls[0][0].firstTry).toBe(false);
  });

  it('Gacha: handle turns immediately even while gachaStart narration is unresolved', async () => {
    const onOpened = vi.fn();
    render(createElement(Gacha, { prize: { type: 'friend', id: 'dog' }, assist: false, onOpened }));
    const handle = host.querySelector<HTMLElement>('[data-testid="gacha-handle"]')!;
    // gachaStart is still pending (unresolved!)
    act(() => { handle.click(); });
    expect(host.querySelector('.gacha')?.classList.contains('stage-turning')).toBe(true);
  });

  it('FeedGame TrayFeed: wrong tray narration does not lock choosing the right tray', async () => {
    const onRound = vi.fn();
    render(createElement(FeedGame, { level: 3, round: 1, eater: 'bear', first: false, assist: false, onRound }));
    const need = Number(host.querySelector<HTMLElement>('[data-mode="trays"]')!.dataset.need);
    const trays = [...host.querySelectorAll<HTMLElement>('[data-tray]')];
    const wrong = trays.find(t => Number(t.dataset.count) !== need)!;
    const right = trays.find(t => Number(t.dataset.count) === need)!;
    // Wrong tray narration stays unresolved!
    touch(wrong, 100, 400, 1);
    expect(wrong.classList.contains('wobble')).toBe(true);
    // Immediately tap right tray without waiting for narration
    touch(right, 300, 400, 2);
    await flushAll(9000);
    expect(onRound).toHaveBeenCalledWith({ count: need, firstTry: false });
  });

  it('WordOlder (errand): cards are never disabled during narration', () => {
    render(createElement(WordOlder, { first: true, assist: false, onRound: vi.fn() }));
    const cards = [...host.querySelectorAll<HTMLButtonElement>('[data-testid^="errand-"]')];
    expect(cards.length).toBe(4);
    for (const c of cards) expect(c.disabled).toBe(false);
    // Tapping during intro skips intro and starts the errand call
    touch(cards[0], 100, 300, 1);
    expect(effects).toContain('puni');
    expect(said.length).toBeGreaterThanOrEqual(2);
  });

  it('BakeOlder: oven ingredient buttons are never disabled during narration', () => {
    render(createElement(BakeOlder, { seed: 0, assist: false, onRound: vi.fn(), close: vi.fn() }));
    const btns = [...host.querySelectorAll<HTMLButtonElement>('[data-testid^="pair-oven-"]')];
    expect(btns.length).toBe(4);
    for (const b of btns) expect(b.disabled).toBe(false);
  });
});
