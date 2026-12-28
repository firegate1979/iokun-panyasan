// いないいない ばあ・どこかな？: the hiding moment is always shown, and a wrong
// bush gives a butterfly. After hiding, L4 swaps once and L5 swaps twice so
// the child can follow the hiding place with their eyes.
import type { Rng } from './word';

export type PeekRound = {
  level: number;
  spots: number;
  /** spot index -> friend key hiding there (a spot keeps its friend when it moves) */
  hidden: Record<number, string>;
  /** the friend to find */
  target: string;
  targetSpot: number;
  /** L4: the two spots (one is always the target's) that change places once */
  swap?: [number, number];
  secondSwap?: [number, number];
};

export type PeekPlay = { round: PeekRound; misses: number; done: boolean; faded: number[]; peeking: boolean };
export type PeekTouch =
  | { kind: 'found'; friend: string; firstTry: boolean }
  | { kind: 'butterfly' } // empty bush: "ちょうちょさん だったね"
  | { kind: 'other'; friend: string } // L3: the other friend says hello
  | { kind: 'ignored' };

export function makePeekRound(level: number, friends: readonly string[], rng: Rng): PeekRound {
  const spots = level <= 0 ? 1 : level === 1 ? 2 : 3;
  const pool = friends.length ? friends : ['rabbit'];
  const a = pool[Math.floor(rng() * pool.length) % pool.length];
  const targetSpot = Math.floor(rng() * spots) % spots;
  const hidden: Record<number, string> = { [targetSpot]: a };
  if (level === 3) {
    const others = pool.filter((f) => f !== a);
    const b = others.length ? others[Math.floor(rng() * others.length) % others.length] : a;
    const free = [...Array(spots).keys()].filter((i) => i !== targetSpot);
    hidden[free[Math.floor(rng() * free.length) % free.length]] = b;
  }
  if (level >= 4) {
    const free = [...Array(spots).keys()].filter((i) => i !== targetSpot);
    const other = free[Math.floor(rng() * free.length) % free.length];
    const remaining = free.find(i => i !== other)!;
    return { level, spots, hidden, target: a, targetSpot, swap: [targetSpot, other],
      ...(level >= 5 ? { secondSwap: [targetSpot, remaining] as [number, number] } : {}) };
  }
  return { level, spots, hidden, target: a, targetSpot };
}

/** Where each spot stands on screen (left to right) once the swap has happened. */
export function slotsAfterSwap(round: PeekRound): number[] {
  const slots = [...Array(round.spots).keys()];
  for (const swap of [round.swap, round.secondSwap]) {
    if (!swap) continue;
    const x = slots.indexOf(swap[0]), y = slots.indexOf(swap[1]);
    [slots[x], slots[y]] = [slots[y], slots[x]];
  }
  return slots;
}

export const startPeek = (round: PeekRound): PeekPlay => ({ round, misses: 0, done: false, faded: [], peeking: false });

export function touchSpot(play: PeekPlay, spot: number): [PeekPlay, PeekTouch] {
  const { round } = play;
  if (play.done || spot < 0 || spot >= round.spots || play.faded.includes(spot)) return [play, { kind: 'ignored' }];
  if (spot === round.targetSpot) return [{ ...play, done: true }, { kind: 'found', friend: round.target, firstTry: play.misses === 0 }];
  const misses = play.misses + 1;
  const faded = misses >= 2 ? [...Array(round.spots).keys()].filter((i) => i !== round.targetSpot) : play.faded;
  const next = { ...play, misses, faded, peeking: true };
  const other = round.hidden[spot];
  return [next, other ? { kind: 'other', friend: other } : { kind: 'butterfly' }];
}
