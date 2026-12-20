// Adaptive level (zone of proximal development) for each play.
// A level only rises after first-try successes on at least two different days,
// and falls when help was needed on most recent rounds. A few tries at 27 months
// never label a play as "difficult".

export type GameKind = 'word' | 'feed' | 'peek' | 'match' | 'wash' | 'bake' | 'ride';
export type Outcome = { day: string; firstTry: boolean };
export type LevelState = { level: number; hist: Outcome[] };
/** Parent override: 'auto' or a fixed step 0-3. */
export type LevelSetting = 'auto' | 0 | 1 | 2 | 3;

export const LEVEL_RANGE: Record<GameKind, { min: number; max: number; start: number }> = {
  word: { min: 0, max: 3, start: 1 }, // L0 picture book, L1 two cards, L2 three cards, L3 same category
  feed: { min: 1, max: 4, start: 1 }, // L1 one, L2 two, L3 three, L4 two of three
  peek: { min: 0, max: 3, start: 1 }, // L0 one cloth, L1 two bushes, L2 three bushes, L3 two hidden + named
  match: { min: 1, max: 4, start: 1 },
  wash: { min: 0, max: 4, start: 1 },
  bake: { min: 0, max: 4, start: 1 },
  ride: { min: 0, max: 4, start: 1 },
};

const HIST = 8;
const PROMOTE_WINDOW = 6;
const PROMOTE_NEEDED = 5;
const DEMOTE_WINDOW = 4;
const DEMOTE_MISSES = 3;

export const initialLevel = (kind: GameKind): LevelState => ({ level: LEVEL_RANGE[kind].start, hist: [] });

export function record(kind: GameKind, state: LevelState, outcome: Outcome): LevelState {
  const range = LEVEL_RANGE[kind];
  const hist = [...state.hist, outcome].slice(-HIST);
  const recent = hist.slice(-PROMOTE_WINDOW);
  const firstTries = recent.filter((o) => o.firstTry);
  const days = new Set(firstTries.map((o) => o.day));
  if (recent.length >= PROMOTE_WINDOW && firstTries.length >= PROMOTE_NEEDED && days.size >= 2 && state.level < range.max)
    return { level: state.level + 1, hist: [] };
  const tail = hist.slice(-DEMOTE_WINDOW);
  if (tail.length >= DEMOTE_WINDOW && tail.filter((o) => !o.firstTry).length >= DEMOTE_MISSES && state.level > range.min)
    return { level: state.level - 1, hist: [] };
  return { level: state.level, hist };
}

/** The level actually played: the parent's fixed step wins over the adaptive one. */
export function effectiveLevel(kind: GameKind, state: LevelState, setting: LevelSetting): number {
  const range = LEVEL_RANGE[kind];
  if (setting === 'auto') return Math.min(range.max, Math.max(range.min, state.level));
  // Feed has no "L0": step n plays feed level n+1 (one, two, three, two of three).
  return kind === 'feed' ? setting + 1 : Math.max(range.min, setting);
}
