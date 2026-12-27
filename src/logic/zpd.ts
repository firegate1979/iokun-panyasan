// Adaptive level (zone of proximal development) for each play.
// v2.1: a level rises as soon as the child is clearly ready (four first-try
// successes in a row, or four of the last five), even on the same day, and only
// falls when help was needed on four of the last five rounds. A play that has
// slipped to its gentlest step (L0) returns to L1 after two finished rounds, so
// no play can ever get stuck there.

export type GameKind = 'word' | 'feed' | 'peek' | 'match' | 'wash' | 'bake' | 'ride';
export type Outcome = { day: string; firstTry: boolean };
export type LevelState = { level: number; hist: Outcome[] };
/** Parent override: 'auto' or a fixed step 0-3 (kept for older saves and the cloud contract). */
export type LevelSetting = 'auto' | 0 | 1 | 2 | 3;

export const LEVEL_RANGE: Record<GameKind, { min: number; max: number; start: number }> = {
  word: { min: 0, max: 4, start: 1 }, // L0 picture book, L1 two cards, L2 three, L3 same category ×4, L4 two-part prompts ×4
  feed: { min: 1, max: 4, start: 1 }, // L1 one of two, L2 two of three-four, L3 three of four-five / pick the plate, L4 sharing
  peek: { min: 0, max: 4, start: 1 }, // L0 one cloth, L1 two bushes, L2 three, L3 two hidden + named, L4 one swap to follow
  match: { min: 1, max: 4, start: 1 }, // L4 colour × shape
  wash: { min: 0, max: 4, start: 1 }, // L3 four-five things into two boxes, L4 five into three
  bake: { min: 0, max: 4, start: 1 }, // L2 topping order, L3 shape + topping, L4 dough + shape + topping
  ride: { min: 0, max: 4, start: 1 }, // L3/L4 pack the marked boxes before leaving
};

const HIST = 8;
const STREAK = 4;
const PROMOTE_WINDOW = 5;
const PROMOTE_NEEDED = 4;
const DEMOTE_WINDOW = 5;
const DEMOTE_MISSES = 4;
const L0_RETURN = 2;

export const initialLevel = (kind: GameKind): LevelState => ({ level: LEVEL_RANGE[kind].start, hist: [] });

export function record(kind: GameKind, state: LevelState, outcome: Outcome): LevelState {
  const range = LEVEL_RANGE[kind];
  const hist = [...state.hist, outcome].slice(-HIST);
  if (state.level < 1 && hist.length >= L0_RETURN) return { level: Math.min(range.max, 1), hist: [] };
  const streak = hist.length >= STREAK && hist.slice(-STREAK).every((o) => o.firstTry);
  const recent = hist.slice(-PROMOTE_WINDOW);
  const mostly = recent.length >= PROMOTE_WINDOW && recent.filter((o) => o.firstTry).length >= PROMOTE_NEEDED;
  if ((streak || mostly) && state.level < range.max) return { level: state.level + 1, hist: [] };
  const tail = hist.slice(-DEMOTE_WINDOW);
  if (tail.length >= DEMOTE_WINDOW && tail.filter((o) => !o.firstTry).length >= DEMOTE_MISSES && state.level > range.min)
    return { level: state.level - 1, hist: [] };
  return { level: state.level, hist };
}

export const clampLevel = (kind: GameKind, level: number) =>
  Math.min(LEVEL_RANGE[kind].max, Math.max(LEVEL_RANGE[kind].min, Math.round(Number(level) || 0)));

/** The level actually played: the parent's fixed step wins over the adaptive one. */
export function effectiveLevel(kind: GameKind, state: LevelState, setting: LevelSetting): number {
  const range = LEVEL_RANGE[kind];
  if (setting === 'auto') return Math.min(range.max, Math.max(range.min, state.level));
  // Feed has no "L0": step n plays feed level n+1 (one, two, three, sharing).
  return kind === 'feed' ? setting + 1 : Math.max(range.min, setting);
}

/** Preserve the levels shown in a legacy fixed mode when adjusting one play in adaptive mode. */
export function adaptiveBaseline(zpd: Record<GameKind, LevelState>, setting: LevelSetting): Record<GameKind, LevelState> {
  if (setting === 'auto') return zpd;
  const baseline = { ...zpd };
  for (const kind of Object.keys(LEVEL_RANGE) as GameKind[]) {
    baseline[kind] = { level: effectiveLevel(kind, zpd[kind], setting), hist: [] };
  }
  return baseline;
}

/** Parent presets: raise every play to at least `floor`, keep higher levels, stay adaptive. */
export function raiseAll(zpd: Record<GameKind, LevelState>, floor: number): Record<GameKind, LevelState> {
  return Object.fromEntries((Object.keys(zpd) as GameKind[]).map((k) => {
    const level = Math.max(zpd[k].level, clampLevel(k, floor));
    return [k, level === zpd[k].level ? zpd[k] : { level, hist: [] }];
  })) as Record<GameKind, LevelState>;
}
