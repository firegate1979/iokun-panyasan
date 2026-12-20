// パンを どうぞ (1・2・3): one tap = one bun = one spoken count.
// The friend stops by itself when full, so "too many" can never happen.

export type FeedRound = { level: number; need: number; plate: number };
export type FeedPlay = FeedRound & { eaten: number; done: boolean };
export type FeedGive =
  | { kind: 'eat'; count: number; full: boolean; leftover: number }
  | { kind: 'ignored' };

export function makeFeedRound(level: number): FeedRound {
  switch (level) {
    case 1: return { level, need: 1, plate: 1 };
    case 2: return { level, need: 2, plate: 2 };
    case 3: return { level, need: 3, plate: 3 };
    default: return { level: 4, need: 2, plate: 2 };
  }
}

export const startFeed = (round: FeedRound): FeedPlay => ({ ...round, eaten: 0, done: false });

export function give(play: FeedPlay): [FeedPlay, FeedGive] {
  if (play.done || play.eaten >= play.need) return [play, { kind: 'ignored' }];
  const eaten = play.eaten + 1;
  const full = eaten >= play.need;
  return [{ ...play, eaten, done: full }, { kind: 'eat', count: eaten, full, leftover: full ? play.plate - eaten : 0 }];
}

export type Sharing = { served: readonly number[]; helped: boolean };
export const startSharing: Sharing = { served: [], helped: false };

/** Either friend may go first. Tapping a full plate leaves both portions intact. */
export function shareBread(state: Sharing, seat: number): Sharing {
  if (state.served.length >= 2 || (seat !== 0 && seat !== 1)) return state;
  if (state.served.includes(seat)) return { ...state, helped: true };
  return { ...state, served: [...state.served, seat] };
}

export const COUNT_WORDS = ['ひとつ', 'ふたつ', 'みっつ'] as const;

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

/** The friend to serve when the shared bread itself is tapped: the first one still waiting. */
export const nextSeat = (state: Sharing): number | undefined => [0, 1].find(seat => !state.served.includes(seat));
