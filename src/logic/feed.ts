// パンを どうぞ: one tap = one bun = one spoken count. The friend stops by itself
// when full, so "too many" never happens; leftover buns simply stay on the plate.
// v2.1 levels (the number has to be meant, not just tapped):
//   L1 ひとつ   one bun from a plate of two
//   L2 ふたつ   two buns from a plate of three or four
//   L3 みっつ   three from four or five, or pick the plate that has just the right number
//   L4 わけっこ  share between two friends: one each, or two each
// A round is "first try" only when the child stopped at the asked number (no taps
// on a full friend) and chose the right plate straight away.
import type { Rng } from './word';

export type FeedMode = 'count' | 'trays' | 'share';
export type FeedRound = { level: number; need: number; plate: number; mode: FeedMode; trays?: number[]; per?: number };
export type FeedPlay = FeedRound & { eaten: number; done: boolean };
export type FeedGive =
  | { kind: 'eat'; count: number; full: boolean; leftover: number }
  | { kind: 'ignored' };

export function makeFeedRound(level: number, round = 0, rng: Rng = Math.random): FeedRound {
  switch (level) {
    case 1: return { level, need: 1, plate: 2, mode: 'count' };
    case 2: return { level, need: 2, plate: round % 2 ? 4 : 3, mode: 'count' };
    case 3: {
      if (round % 2 === 0) return { level, need: 3, plate: Math.floor(round / 2) % 2 ? 5 : 4, mode: 'count' };
      const need = Math.floor(round / 2) % 2 ? 2 : 3;
      const trays = [1, 2, 3];
      for (let i = trays.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1)) % (i + 1);
        [trays[i], trays[j]] = [trays[j], trays[i]];
      }
      return { level, need, plate: 3, mode: 'trays', trays };
    }
    default: {
      const per = round % 2 === 0 ? 2 : 1;
      return { level: 4, need: per * 2, plate: per * 2, mode: 'share', per };
    }
  }
}

export const startFeed = (round: FeedRound): FeedPlay => ({ ...round, eaten: 0, done: false });

export function give(play: FeedPlay): [FeedPlay, FeedGive] {
  if (play.done || play.eaten >= play.need) return [play, { kind: 'ignored' }];
  const eaten = play.eaten + 1;
  const full = eaten >= play.need;
  return [{ ...play, eaten, done: full }, { kind: 'eat', count: eaten, full, leftover: full ? play.plate - eaten : 0 }];
}

// ---------------------------------------------------------------- pick the plate (L3)
export type TrayPlay = { need: number; trays: number[]; misses: number; faded: number[]; done: boolean };
export type TrayPick = { kind: 'right'; firstTry: boolean } | { kind: 'other'; count: number } | { kind: 'ignored' };
export const startTrays = (round: FeedRound): TrayPlay => ({ need: round.need, trays: round.trays ?? [1, 2, 3], misses: 0, faded: [], done: false });

/** A plate with another number is counted aloud and offered again; two misses leave only the right plate. */
export function pickTray(play: TrayPlay, index: number): [TrayPlay, TrayPick] {
  if (play.done || index < 0 || index >= play.trays.length || play.faded.includes(index)) return [play, { kind: 'ignored' }];
  if (play.trays[index] === play.need) return [{ ...play, done: true }, { kind: 'right', firstTry: play.misses === 0 }];
  const misses = play.misses + 1;
  const faded = misses >= 2 ? play.trays.flatMap((n, i) => (n === play.need ? [] : [i])) : play.faded;
  return [{ ...play, misses, faded }, { kind: 'other', count: play.trays[index] }];
}

// ---------------------------------------------------------------- sharing (L4)
export type Sharing = { given: [number, number]; per: number; extra: number; helped: boolean };
export const startSharing = (per = 1): Sharing => ({ given: [0, 0], per, extra: 0, helped: false });
export const shareDone = (s: Sharing) => s.given[0] >= s.per && s.given[1] >= s.per;

/** One bun to that friend. A friend who already has enough just smiles (counted as an extra tap). */
export function shareBread(state: Sharing, seat: number): Sharing {
  if (shareDone(state) || (seat !== 0 && seat !== 1)) return state;
  if (state.given[seat] >= state.per) return { ...state, extra: state.extra + 1 };
  const given: [number, number] = [state.given[0], state.given[1]];
  given[seat]++;
  return { ...state, given };
}

/** The friend to serve when the shared bread itself is tapped: the one with fewer buns. */
export const nextSeat = (state: Sharing): number | undefined =>
  shareDone(state) ? undefined : state.given[1] < state.given[0] ? 1 : state.given[0] < state.per ? 0 : 1;

/** Fair share without extra taps or help from the bread itself. */
export const shareFirstTry = (s: Sharing) => s.extra === 0 && !s.helped;

export const COUNT_WORDS = ['ひとつ', 'ふたつ', 'みっつ', 'よっつ'] as const;

export type Point = { x: number; y: number };

/**
 * Which bun does a touch at (x, y) mean? The closest one still on the plate, so a
 * slap on the rim or between two buns always sends one. Undefined when none is left.
 */
export function nearestBun(centers: readonly Point[], free: readonly boolean[], x: number, y: number): number | undefined {
  let best: number | undefined;
  let bd = Infinity;
  centers.forEach((c, i) => {
    if (!free[i]) return;
    const d = (c.x - x) ** 2 + (c.y - y) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  return best;
}
