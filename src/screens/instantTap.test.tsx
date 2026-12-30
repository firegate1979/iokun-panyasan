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
const { WashGame } = await import('./Journey');
const { HomeButton, Tap } = await import('../ui/Tap');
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
  it.each(['truck', 'hands'] as const)('WashGame: each %s phase responds during narration and finishes after one touch', mode => {
    const done = vi.fn();
    render(createElement(WashGame, { level: 1, index: mode === 'hands' ? 1 : 0, firstToday: false, assist: false, done }));
    const game = host.querySelector<HTMLElement>('[data-testid="game-wash"]')!;
    const target = host.querySelector<HTMLButtonElement>('[data-testid="wash-target"]')!;
    vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(new DOMRect(40, 150, 600, 400));
    const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
    target.setPointerCapture = () => { throw new DOMException('Capture unavailable', 'NotFoundError'); };
    expect(game.dataset.phase).toBe('scrub');
    touch(target);
    expect(game.dataset.phase).toBe('rinse');
    expect(effects).toEqual(['puni']);
    expect(target.querySelectorAll('.foam i')).toHaveLength(2);
    advance(280);
    expect(target.querySelectorAll('.foam i').length).toBeGreaterThan(2);
    advance(280);
    expect(game.dataset.phase).toBe('rinse');
    // The finger was held across the transition, moved, and then released.
    act(() => target.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 350, clientY: 400 })));
    lift(target);
    act(() => target.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })));
    advance(600);
    expect(game.dataset.phase).toBe('rinse');

    touch(target);
    lift(target);
    expect(effects.at(-1)).toBe('whoosh');
    expect(target.querySelector('.wash-spray')).not.toBeNull();
    advance(560);
    if (mode === 'hands') {
      expect(game.dataset.phase).toBe('dry');
      touch(target);
      lift(target);
      advance(560);
    }
    expect(game.dataset.phase).toBe('done');
    expect(game.textContent).not.toMatch(/[\p{L}\p{N}]/u);
    expect(game.querySelector('svg text')).toBeNull();
    advance(1150);
    expect(done).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('WashGame: L0 tidying still puts away one toy per tap', () => {
    render(createElement(WashGame, { level: 0, index: 0, firstToday: true, assist: false, done: vi.fn() }));
    const game = host.querySelector<HTMLElement>('[data-testid="game-wash"]')!;
    const toys = game.querySelector<HTMLButtonElement>('[data-testid="wash-toys"]')!;
    act(() => toys.click());
    const target = game.querySelector<HTMLButtonElement>('[data-testid="wash-target"]')!;
    for (const toy of ['🧸', '🚗', '🪀']) {
      expect(game.dataset.phase).toBe('tidy');
      expect(target.querySelector('.wash-tool')?.textContent).toBe(toy);
      act(() => target.click());
    }
    expect(game.dataset.phase).toBe('done');
  });

  it('WordGame: tapping the wrong card during intro skips intro, bounces, asks now, and does NOT count a miss', async () => {
    const onRound = vi.fn();
    render(createElement(WordGame, { level: 1, recent: [], first: true, assist: false, onRound }));
    expect(said[0]).toEqual(['intro.word']);

    const wrong = host.querySelector<HTMLElement>('.card:not([data-target])')!;
    const target = host.querySelector<HTMLElement>('.card[data-target]')!;
    // Tap wrong card while intro.word has NOT resolved yet
    touch(wrong, 100, 300, 1);
    lift(wrong, 100, 300, 1);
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
    lift(wrong, 100, 300, 1);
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
    lift(wrong, 100, 300, 1);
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
    lift(wrong, 100, 400, 1);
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
    render(createElement(BakeOlder, { seed: 0, assist: false, onRound: vi.fn(), guest: 'rabbit' }));
    const btns = [...host.querySelectorAll<HTMLButtonElement>('[data-testid^="pair-oven-"]')];
    expect(btns.length).toBe(4);
    for (const b of btns) expect(b.disabled).toBe(false);
  });
});

it('the child home button holds for 700 ms, cancels a tap and renders only pictures', () => {
  vi.useRealTimers();
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  const close = vi.fn();
  render(createElement(HomeButton, { label: 'ひろばへ もどる', onDone: close }));
  const button = host.querySelector('button')!;
  const frame = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
  expect(button.textContent).toBe('');
  expect(button.querySelector('svg text')).toBeNull();
  touch(button);
  frame(64);
  lift(button);
  act(() => button.click());
  frame(768);
  expect(close).not.toHaveBeenCalled();
  expect(button.style.getPropertyValue('--p')).toBe('0');
  touch(button);
  frame(688);
  expect(close).not.toHaveBeenCalled();
  expect(Number(button.style.getPropertyValue('--p'))).toBeGreaterThan(0.9);
  frame(32);
  expect(close).toHaveBeenCalledTimes(1);
  lift(button);
});


it('allows separate play targets and simultaneous fingers on one instrument', () => {
  const taps = vi.fn();
  const instruments = vi.fn();
  const renderPair = (multiTouch: boolean) => render(createElement('div', {},
    ...[1, 2].map(i => createElement(Tap, { key: i, instant: true, multiTouch, label: `tap ${i}`,
      children: null, onTap: multiTouch ? instruments : taps }))));
  renderPair(false);
  const first = host.querySelectorAll('button');
  touch(first[0], 100, 300, 1);
  touch(first[1], 200, 300, 2);
  expect(taps).toHaveBeenCalledTimes(2);
  lift(first[0], 100, 300, 1);
  lift(first[1], 200, 300, 2);
  renderPair(true);
  const second = host.querySelectorAll('button');
  touch(second[0], 100, 300, 3);
  touch(second[0], 100, 300, 4);
  expect(instruments).toHaveBeenCalledTimes(2);
});

it('a second contact releasing on home cannot cancel its first hold', () => {
  vi.useRealTimers();
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  const done = vi.fn();
  render(createElement(HomeButton, { label: 'ひろばへ もどる', onDone: done }));
  const button = host.querySelector('button')!;
  touch(button, 100, 300, 1);
  act(() => vi.advanceTimersByTime(100));
  touch(button, 105, 300, 2);
  lift(button, 105, 300, 2);
  act(() => vi.advanceTimersByTime(620));
  expect(done).toHaveBeenCalledTimes(1);
  lift(button, 100, 300, 1);
});
