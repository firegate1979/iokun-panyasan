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
    default: return { level: 4, need: 2, plate: 3 }; // three on the plate, asked for two
  }
}

export const startFeed = (round: FeedRound): FeedPlay => ({ ...round, eaten: 0, done: false });

export function give(play: FeedPlay): [FeedPlay, FeedGive] {
  if (play.done || play.eaten >= play.need) return [play, { kind: 'ignored' }];
  const eaten = play.eaten + 1;
  const full = eaten >= play.need;
  return [{ ...play, eaten, done: full }, { kind: 'eat', count: eaten, full, leftover: full ? play.plate - eaten : 0 }];
}

export const COUNT_WORDS = ['ひとつ', 'ふたつ', 'みっつ'] as const;
export const feedLines = {
  hungry: (name: string) => `${name}、おなか ぺこぺこ。`,
  ask: (need: number) => `ぱんを ${COUNT_WORDS[need - 1]} どうぞ！`,
  count: (n: number) => ['ぱくっ、いーち！', 'ぱくっ、にーい！', 'ぱくっ、さーん！'][n - 1],
  more: 'もう ひとつ どうぞ。',
  full: 'おなか いっぱい！ ごちそうさま！',
  leftover: 'のこりは、また こんどね。',
};
