import { finishSession, type Save } from './save';
import { effectiveLevel, LEVEL_RANGE, type GameKind } from './zpd';

const GAMES = ['word', 'feed', 'peek', 'match', 'wash'] as const;
const DELIVERY_INTERVAL = 3;

const today = (s: Save, k: GameKind) => s.today.rounds?.[k] ?? 0;
export const roundSeed = (s: Save, k: GameKind) => s.stats?.kinds[k] ?? 0;
export const struggling = (s: Save, k: GameKind) => s.zpd[k].hist.slice(-3).filter(o => !o.firstTry).length >= 2;
export const fluent = (s: Save, k: GameKind) => {
  const recent = s.zpd[k].hist.slice(-3);
  return recent.length === 3 && recent.every(o => o.firstTry);
};
export const warmingUp = (s: Save, k: GameKind) => roundSeed(s, k) < 20 || (today(s, k) === 0 && struggling(s, k));
export const courseWarmup = (s: Save, k: GameKind, position: number) => position > 0 && warmingUp(s, k);
export const playedLevel = (s: Save, k: GameKind, position: number) =>
  Math.max(LEVEL_RANGE[k].min, effectiveLevel(k, s.zpd[k], s.settings.level) - Number(courseWarmup(s, k, position)));

export const completeCourseRound = (s: Save, course: readonly GameKind[], position: number) =>
  position + 1 === course.length ? finishSession(s, course[0]) : s;

export function favorite(s: Save, used: readonly GameKind[]): GameKind {
  return GAMES.filter(k => !used.includes(k)).sort((a, b) =>
    today(s, a) - today(s, b) || Number(fluent(s, b)) - Number(fluent(s, a)) ||
    roundSeed(s, b) - roundSeed(s, a))[0];
}

export function planCourse(s: Save, first: GameKind, arrival: boolean): GameKind[] {
  const [help, nextHelp] = GAMES.filter(k => k !== first).sort((a, b) =>
    today(s, a) - today(s, b) || Number(struggling(s, b)) - Number(struggling(s, a)) ||
    roundSeed(s, a) - roundSeed(s, b));
  if (arrival) return [first, help];
  const story = s.today.sessions % DELIVERY_INTERVAL === 0;
  const opening: GameKind[] = [first, help, story && first !== 'bake' ? 'bake' : nextHelp];
  // The bake in this course supplies cargo even when the basket starts empty.
  return [...opening, story && !s.pendingCapsule ? 'ride' : favorite(s, opening)];
}

const stops = ['forest', 'harbor', 'camp'] as const;
export const deliveryStop = (s: Save) => [...stops].sort((a, b) =>
  (s.today.trips?.[a] ?? 0) - (s.today.trips?.[b] ?? 0))[0];
