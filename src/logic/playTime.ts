export const MINUTE = 60_000;
export const WARNING_MS = 2 * MINUTE;
export const GRACE_MS = 90_000;
export const CHECKPOINT_MS = 15_000;
const DAY_MS = 24 * 60 * MINUTE;
const JST_OFFSET = 9 * 60 * MINUTE;

export const TIME_LIMITS = [10, 20, 30, 0] as const;
export type TimeLimit = typeof TIME_LIMITS[number];
export type PlayTime = { day: string; usedMs: number; syncedUsedMs?: number; budgetMs: number; wakes: number; lockGen?: number; warned: boolean };
export type ClockSample = { wall: number; mono: number };

export function dayKey(now = new Date()): string {
  return new Date(now.getTime() + JST_OFFSET).toISOString().slice(0, 10);
}

export const newPlayTime = (day: string): PlayTime => ({ day, usedMs: 0, budgetMs: 0, wakes: 0, warned: false });

export function migrateLimit(sessions: unknown): TimeLimit {
  if (sessions === 0) return 0;
  return sessions === 3 || sessions === 5 ? 30 : 20;
}

export function remainingMs(time: PlayTime, limit: TimeLimit): number {
  return limit === 0 ? Infinity : Math.max(0, limit * MINUTE + time.budgetMs - time.usedMs);
}

/** Attribute the monotonic interval on each side of midnight to its JST date.
 * Older days' timers are discarded, while their play records live in the save. */
export function advanceTime(time: PlayTime, from: ClockSample, to: ClockSample, active: boolean): PlayTime {
  const day = dayKey(new Date(to.wall));
  const elapsed = active ? Math.max(0, to.mono - from.mono) : 0;
  if (day === time.day) return elapsed ? { ...time, usedMs: time.usedMs + elapsed } : time;
  const midnight = Math.floor((to.wall + JST_OFFSET) / DAY_MS) * DAY_MS - JST_OFFSET;
  const fraction = to.wall > from.wall ? Math.max(0, Math.min(1, (to.wall - midnight) / (to.wall - from.wall))) : 0;
  return { ...newPlayTime(day), usedMs: Math.round(elapsed * fraction) };
}

export function grantTime(time: PlayTime, limit: TimeLimit, extra: boolean): PlayTime {
  const budgetMs = extra ? Math.max(time.budgetMs, time.usedMs - limit * MINUTE) + 5 * MINUTE : time.usedMs;
  const { lockGen: _, ...active } = time;
  return { ...active, budgetMs, wakes: time.wakes + 1, warned: false };
}
