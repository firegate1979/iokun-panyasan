// Device-local progress and settings (localStorage). Photos are never stored
// here: they live only in the separate IndexedDB store in src/photo.
import { initialLevel, record, type GameKind, type LevelSetting, type LevelState, type Outcome } from './zpd';
import { dayKey, grantTime, migrateLimit, newPlayTime, TIME_LIMITS, type PlayTime, type TimeLimit } from './playTime';
export { dayKey } from './playTime';

export const ROUNDS_PER_SESSION = 4;
export type SessionLimit = 1 | 2 | 3 | 5 | 0; // 0 = no limit
export type Crowd = 4 | 8 | 12;
export type NextUp = 'none' | 'bath' | 'meal' | 'bed';

export type Settings = {
  nickname: string;
  volume: number;
  voice: boolean;
  music: boolean;
  /** Legacy cloud preference, retained for pre-1.3 clients. */
  sessionsPerDay: SessionLimit;
  timeLimit: TimeLimit;
  crowd: Crowd;
  level: LevelSetting;
  nextUp: NextUp;
};

export type DayLog = {
  day: string;
  sessions: number;
  asleep: boolean;
  plays: Record<GameKind, number>;
  words: string[];
  counts: number[];
  found: number;
  /** v1.2 family report: rounds per play, capsules opened, first-try feeds by level, repeated word taps. */
  rounds?: Record<GameKind, number>;
  prizes?: number;
  ff?: Record<string, number>;
  rep?: number;
};

/** v1.2 cumulative counts for the parents' view (numbers and fixed word IDs only). */
export type Stats = {
  words: Record<string, number>;
  feed: Record<'1' | '2' | '3' | '4', number>;
  kinds: Record<GameKind, number>;
  rounds: number;
  repeats: number;
};
export const emptyStats = (): Stats => ({ words: {}, feed: { 1: 0, 2: 0, 3: 0, 4: 0 }, kinds: { word: 0, feed: 0, peek: 0 }, rounds: 0, repeats: 0 });

export type Save = {
  v: 1;
  settings: Settings;
  opened: number;
  zpd: Record<GameKind, LevelState>;
  recentWords: string[];
  today: DayLog;
  history: DayLog[];
  stats?: Stats;
  playTime: PlayTime;
  migrationNotice?: boolean;
  pendingCapsule?: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  nickname: 'いお',
  volume: 0.8,
  voice: true,
  music: true,
  sessionsPerDay: 1,
  timeLimit: 20,
  crowd: 8,
  level: 'auto',
  nextUp: 'none',
};

export const KINDS: readonly GameKind[] = ['word', 'feed', 'peek'];

export const emptyDay = (day: string): DayLog => ({
  day, sessions: 0, asleep: false, plays: { word: 0, feed: 0, peek: 0 }, words: [], counts: [], found: 0,
});

export function freshSave(day = dayKey()): Save {
  return {
    v: 1,
    settings: { ...DEFAULT_SETTINGS },
    opened: 0,
    zpd: { word: initialLevel('word'), feed: initialLevel('feed'), peek: initialLevel('peek') },
    recentWords: [],
    today: emptyDay(day),
    playTime: newPlayTime(day),
    history: [],
  };
}

/** A new calendar day wakes the bakery up again; yesterday moves to history. */
export function rollDay(save: Save, day = dayKey()): Save {
  if (save.today.day === day) return save;
  const history = [...save.history, save.today].filter((d) => d.sessions || d.words.length || d.counts.length || d.found || d.rounds?.word || d.rounds?.feed || d.rounds?.peek).slice(-14);
  return { ...save, today: emptyDay(day), playTime: newPlayTime(day), history };
}

export function finishSession(save: Save, kind: GameKind): Save {
  const plays = { ...save.today.plays, [kind]: save.today.plays[kind] + 1 };
  return { ...save, today: { ...save.today, sessions: save.today.sessions + 1, plays } };
}

export const sleep = (save: Save): Save => ({
  ...save, today: { ...save.today, asleep: true },
  playTime: { ...save.playTime, lockGen: save.playTime.wakes },
});

/** Issue a new local time grant without changing the child's play records. */
export const wake = (save: Save, extra = false): Save => ({
  ...save, today: { ...save.today, asleep: false },
  playTime: grantTime(save.playTime, save.settings.timeLimit, extra),
});

export function openCapsule(save: Save): Save {
  const { pendingCapsule: _, ...rest } = save;
  return { ...rest, opened: save.opened + 1, today: { ...save.today, prizes: (save.today.prizes ?? 0) + 1 } };
}

/** One finished round (for the parents' view and the family report). */
export function noteRound(save: Save, kind: GameKind, firstTry: boolean | undefined, level: number): Save {
  const stats = save.stats ?? emptyStats();
  const rounds = { word: 0, feed: 0, peek: 0, ...save.today.rounds };
  rounds[kind] += 1;
  const today: DayLog = { ...save.today, rounds };
  const next: Stats = { ...stats, kinds: { ...stats.kinds, [kind]: stats.kinds[kind] + 1 }, rounds: stats.rounds + 1 };
  if (kind === 'feed' && level >= 1 && level <= 4) {
    const k = String(level) as keyof Stats['feed'];
    next.feed = { ...stats.feed, [k]: stats.feed[k] + 1 };
    if (firstTry) today.ff = { ...save.today.ff, [k]: (save.today.ff?.[k] ?? 0) + 1 };
  }
  return { ...save, today, stats: next };
}

export function recordOutcome(save: Save, kind: GameKind, firstTry?: boolean): Save {
  if (firstTry === undefined || save.settings.level !== 'auto') return save;
  const outcome: Outcome = { day: save.today.day, firstTry };
  return { ...save, zpd: { ...save.zpd, [kind]: record(kind, save.zpd[kind], outcome) } };
}

export function noteWord(save: Save, id: string): Save {
  const words = save.today.words.includes(id) ? save.today.words : [...save.today.words, id];
  const repeat = save.recentWords[save.recentWords.length - 1] === id ? 1 : 0;
  const recentWords = [...save.recentWords.filter((w) => w !== id), id].slice(-30);
  const stats = save.stats ?? emptyStats();
  return {
    ...save, recentWords,
    today: { ...save.today, words, ...(repeat ? { rep: (save.today.rep ?? 0) + 1 } : {}) },
    stats: { ...stats, words: { ...stats.words, [id]: (stats.words[id] ?? 0) + 1 }, repeats: stats.repeats + repeat },
  };
}

export function noteCount(save: Save, n: number): Save {
  return { ...save, today: { ...save.today, counts: [...save.today.counts, n].slice(-50) } };
}

export function noteFound(save: Save): Save {
  return { ...save, today: { ...save.today, found: save.today.found + 1 } };
}

const KEY = 'iokun-panyasan-v1';
export { sanitize as sanitizeSave };

function sanitize(raw: unknown, day: string): Save {
  const base = freshSave(day);
  if (!raw || typeof raw !== 'object' || (raw as Save).v !== 1) return base;
  const r = raw as Partial<Save>;
  const s = { ...base.settings, ...(r.settings ?? {}) };
  const migrated = r.settings != null && !TIME_LIMITS.includes(r.settings.timeLimit);
  if (migrated) s.timeLimit = migrateLimit(r.settings?.sessionsPerDay);
  if (![1, 2, 3, 5, 0].includes(s.sessionsPerDay)) s.sessionsPerDay = 1;
  if (![4, 8, 12].includes(s.crowd)) s.crowd = 8;
  if (!['auto', 0, 1, 2, 3].includes(s.level as never)) s.level = 'auto';
  s.volume = Math.min(1, Math.max(0, Number(s.volume) || 0));
  s.nickname = String(s.nickname ?? '').slice(0, 12);
  const zpd = { ...base.zpd, ...(r.zpd ?? {}) };
  if (migrated) {
    zpd.feed = { ...zpd.feed, hist: [] };
    if (zpd.word.level === 0) zpd.word = { ...zpd.word, hist: [] };
    if (zpd.peek.level === 0) zpd.peek = { ...zpd.peek, hist: [] };
  }
  return rollDay({
    v: 1,
    settings: s,
    opened: Math.max(0, Number(r.opened) || 0),
    zpd,
    recentWords: Array.isArray(r.recentWords) ? r.recentWords.slice(-30) : [],
    today: r.today && typeof r.today.day === 'string' ? { ...emptyDay(r.today.day), ...r.today } : base.today,
    playTime: r.playTime?.day === day && [r.playTime.usedMs, r.playTime.budgetMs, r.playTime.wakes]
      .every(n => Number.isFinite(n) && n >= 0) ? { ...r.playTime, warned: r.playTime.warned === true } : base.playTime,
    ...(migrated || r.migrationNotice === true ? { migrationNotice: true } : {}),
    ...(r.pendingCapsule === true ? { pendingCapsule: true } : {}),
    history: Array.isArray(r.history) ? r.history.slice(-14) : [],
    ...(r.stats && typeof r.stats === 'object' ? { stats: { ...emptyStats(), ...r.stats } } : {}),
  }, day);
}

export function loadSave(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage, day = dayKey()): Save {
  try {
    const text = storage?.getItem(KEY);
    return sanitize(text ? JSON.parse(text) : undefined, day);
  } catch {
    return freshSave(day);
  }
}

export function storeSave(save: Save, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage) {
  try {
    storage?.setItem(KEY, JSON.stringify(save));
  } catch {
    /* Private mode or full storage: play continues in memory. */
  }
}

export const SAVE_KEY = KEY;
