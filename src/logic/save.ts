// Device-local progress and settings (localStorage). Photos are never stored
// here: they live only in the separate IndexedDB store in src/photo.
import { CHIBI, type ChibiId } from '../characters';
import { wordById } from './catalog';
import { PRIZES, LEGACY_PRIZE_COUNT } from './gacha';
import { BASKET_SIZE, DOUGH_COLORS, SHAPES, TOPPINGS, plainBread, type Bread, type Zone } from './journey';
import { clampLevel, initialLevel, raiseAll, record, type GameKind, type LevelSetting, type LevelState, type Outcome } from './zpd';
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
  visits?: Partial<Record<Zone, number>>;
  trips?: Partial<Record<Exclude<Zone, 'plaza'>, number>>;
  usedSec?: number;
  grant?: number;
  lockGen?: number;
};

/** v1.2 cumulative counts for the parents' view (numbers and fixed word IDs only). */
export type Stats = {
  words: Record<string, number>;
  feed: Record<'1' | '2' | '3' | '4', number>;
  kinds: Record<GameKind, number>;
  rounds: number;
  repeats: number;
};
export const KINDS = ['word', 'feed', 'peek', 'match', 'wash', 'bake', 'ride'] as const;
export const gameCounts = (): Record<GameKind, number> => ({ word: 0, feed: 0, peek: 0, match: 0, wash: 0, bake: 0, ride: 0 });
export const emptyStats = (): Stats => ({ words: {}, feed: { 1: 0, 2: 0, 3: 0, 4: 0 }, kinds: gameCounts(), rounds: 0, repeats: 0 });

export type WordProgress = { touched: true; firstDay?: string; supported?: true; retained?: true };

export type Save = {
  v: 2;
  cloudEpoch: number;
  legacyBase: number;
  v2Opened: number;
  basket: Bread[];
  zone: Zone;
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
  /** v2.1 one-time lift: saves with real play history restart every play at L2 or above. */
  zpdBoostV21?: boolean;
  zpdBoostV22?: boolean;
  plazaPickup?: number;
  todayShowcase?: Bread[];
  bakedCollection?: Bread[];
  specialBreads?: { count: number; day: string };
  vocabulary?: Record<string, WordProgress>;
  queuedCapsules?: number;
  capsuleDeferred?: true;
  lastGuest?: ChibiId;
};

/** v2.1: a save counts as "already played" with 20+ rounds, or 5+ rounds of any one play. */
export const BOOST_FLOOR = 2;
const playedEnough = (stats?: Partial<Stats>) => !!stats && ((Number(stats.rounds) || 0) >= 20 ||
  Object.values(stats.kinds ?? {}).some((n) => (Number(n) || 0) >= 5));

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

export const emptyDay = (day: string): DayLog => ({
  day, sessions: 0, asleep: false, plays: gameCounts(), words: [], counts: [], found: 0,
});

export function freshSave(day = dayKey()): Save {
  return {
    v: 2,
    cloudEpoch: 0,
    legacyBase: 0,
    v2Opened: 0,
    basket: [],
    zone: 'plaza',
    settings: { ...DEFAULT_SETTINGS },
    opened: 0,
    zpd: Object.fromEntries(KINDS.map(k => [k, initialLevel(k)])) as Save['zpd'],
    recentWords: [],
    today: emptyDay(day),
    playTime: newPlayTime(day),
    history: [],
    zpdBoostV21: true,
  };
}

/** A new calendar day wakes the bakery up again; yesterday moves to history. */
export function rollDay(save: Save, day = dayKey()): Save {
  if (save.today.day === day) return save;
  const history = [...save.history, dayProgress(save.today, save.playTime)].filter(hasProgress).slice(-14);
  return { ...save, today: emptyDay(day), playTime: newPlayTime(day), history, todayShowcase: undefined, lastGuest: undefined };
}

export const hasProgress = (d: DayLog) => !!(d.sessions || d.words.length || d.counts.length || d.found ||
  d.usedSec || d.visits || KINDS.some(k => d.rounds?.[k]));
export const dayProgress = (d: DayLog, t: PlayTime): DayLog => ({
  ...d, usedSec: (d.usedSec ?? 0) + Math.floor(Math.max(0, t.usedMs - (t.syncedUsedMs ?? 0)) / 1000), grant: t.wakes, lockGen: t.lockGen ?? d.lockGen ?? (d.asleep ? t.wakes : -1),
});

export function addBread(save: Save, bread: Bread): Save {
  return { ...save, basket: [...save.basket, bread].slice(-BASKET_SIZE) };
}
export function replenishBasket(save: Save): Save {
  return save.basket.length ? save : addBread(save, plainBread);
}

export const PLAZA_PICKUPS = ['match', 'wash', 'peek'] as const;
// Keep the v2 slot numbers on disk. Slot 1 used to be the oven.
const pickupSlots = [0, 2, 3] as const;
export const plazaPickupIndex = (slot?: number) => slot === 0 ? 0 : slot === 2 ? 1 : 2;
export const nextPlazaPickup = (slot?: number) => pickupSlots[(plazaPickupIndex(slot) + 1) % pickupSlots.length];

export function showcaseBread(save: Save, bread: Bread): Save {
  const collection = save.bakedCollection ?? save.todayShowcase ?? [];
  const bakedCollection = [...collection.filter(b => b.shape !== bread.shape || b.topping !== bread.topping || b.color !== bread.color), bread];
  return { ...addBread(save, bread), bakedCollection, todayShowcase: [...(save.todayShowcase ?? []), bread].slice(-BASKET_SIZE) };
}

export function visitZone(save: Save, zone: Zone, delivered: boolean): Save {
  const d = save.today;
  const visits = { ...d.visits, [zone]: (d.visits?.[zone] ?? 0) + 1 };
  const trips = delivered && zone !== 'plaza' ? { ...d.trips, [zone]: (d.trips?.[zone] ?? 0) + 1 } : d.trips;
  const queue = delivered && save.pendingCapsule && prizeProgress(save) < PRIZES.length;
  return { ...save, zone, today: { ...d, visits, trips }, ...(delivered ? { basket: save.basket.slice(1), pendingCapsule: true,
    ...(queue ? { queuedCapsules: (save.queuedCapsules ?? 0) + 1 } : {}) } : {}) };
}

export function finishSession(save: Save, kind: GameKind, session = true): Save {
  const plays = { ...save.today.plays, [kind]: save.today.plays[kind] + 1 };
  return { ...save, today: { ...save.today, sessions: save.today.sessions + Number(session), plays } };
}

export const sleep = (save: Save): Save => ({
  ...save, today: { ...save.today, asleep: true },
  ...(save.pendingCapsule ? { capsuleDeferred: true } : {}),
  playTime: { ...save.playTime, lockGen: save.playTime.wakes },
});

/** Issue a new local time grant without changing the child's play records. */
export const wake = (save: Save, extra = false): Save => ({
  ...save, today: { ...save.today, asleep: false },
  playTime: grantTime(save.playTime, save.settings.timeLimit, extra),
});

export const prizeProgress = (s: Pick<Save, 'legacyBase' | 'opened' | 'v2Opened'>) =>
  Math.min(LEGACY_PRIZE_COUNT, s.opened) + s.v2Opened;

export function openCapsule(save: Save): Save {
  const { pendingCapsule: _, capsuleDeferred, queuedCapsules = 0, ...rest } = save;
  return { ...rest, ...(queuedCapsules > 0 ? { pendingCapsule: true, queuedCapsules: queuedCapsules - 1, capsuleDeferred } : {}), opened: Math.min(99999, save.opened + 1), v2Opened: save.v2Opened + Number(save.opened >= LEGACY_PRIZE_COUNT && prizeProgress(save) < PRIZES.length), today: { ...save.today, prizes: (save.today.prizes ?? 0) + 1 } };
}

/** Extra openings use the old wire counter and preserve pre-v2 opening totals. */
export const specialBreadProgress = (s: Pick<Save, 'legacyBase' | 'opened'>) =>
  Math.max(0, s.opened - Math.max(LEGACY_PRIZE_COUNT, s.legacyBase) - (PRIZES.length - LEGACY_PRIZE_COUNT));

export function canDiscoverBread(s: Save): boolean {
  if (s.today.asleep || (s.specialBreads?.day ?? '') >= s.today.day || prizeProgress(s) < PRIZES.length) return false;
  return specialBreadProgress(s) > (s.specialBreads?.count ?? 0) || (s.pendingCapsule === true && s.opened < 99999);
}

export function discoverBread(s: Save): Save {
  if (!canDiscoverBread(s)) return s;
  const count = s.specialBreads?.count ?? 0;
  const next = specialBreadProgress(s) > count ? s : openCapsule(s);
  return { ...next, specialBreads: { count: count + 1, day: s.today.day } };
}

export function learnWord(s: Save, id: string, outcome: 'touch' | 'support' | 'independent'): Save {
  if (!wordById(id)) return s;
  const prior = s.vocabulary?.[id];
  const day = s.today.day;
  const word: WordProgress = {
    ...prior, touched: true, firstDay: prior?.firstDay ?? day,
    ...(outcome === 'support' ? { supported: true } : {}),
    ...(outcome === 'independent' && prior?.firstDay && prior.firstDay < day ? { retained: true } : {}),
  };
  if (prior?.firstDay === word.firstDay && prior?.supported === word.supported && prior?.retained === word.retained) return s;
  return { ...s, vocabulary: { ...s.vocabulary, [id]: word } };
}

/** One finished round (for the parents' view and the family report). */
export function noteRound(save: Save, kind: GameKind, firstTry: boolean | undefined, level: number): Save {
  const stats = save.stats ?? emptyStats();
  const rounds = { ...gameCounts(), ...save.today.rounds };
  rounds[kind] += 1;
  const today: DayLog = { ...save.today, rounds };
  const next: Stats = { ...stats, kinds: { ...stats.kinds, [kind]: stats.kinds[kind] + 1 }, rounds: stats.rounds + 1 };
  if (kind === 'feed' && level >= 1) {
    const k = String(Math.min(level, 4)) as keyof Stats['feed'];
    next.feed = { ...stats.feed, [k]: stats.feed[k] + 1 };
    if (firstTry) today.ff = { ...save.today.ff, [k]: (save.today.ff?.[k] ?? 0) + 1 };
  }
  return { ...save, today, stats: next };
}

export function recordOutcome(save: Save, kind: GameKind, firstTry?: boolean): Save {
  if (save.settings.level !== 'auto' || (firstTry === undefined && save.zpd[kind].level > 0)) return save;
  const outcome: Outcome = { day: save.today.day, firstTry: firstTry ?? false };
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

export const LEGACY_SAVE_KEY = 'iokun-panyasan-v1';
const KEY = 'iokun-panyasan-v2';
export { sanitize as sanitizeSave };

function sanitize(raw: unknown, day: string): Save {
  const base = freshSave(day);
  if (!raw || typeof raw !== 'object' || ![1, 2].includes((raw as Save).v)) return base;
  const r = raw as Partial<Save>;
  const s = { ...base.settings, ...(r.settings ?? {}) };
  const migrated = r.settings != null && !TIME_LIMITS.includes(r.settings.timeLimit);
  if (migrated) s.timeLimit = migrateLimit(r.settings?.sessionsPerDay);
  if (![1, 2, 3, 5, 0].includes(s.sessionsPerDay)) s.sessionsPerDay = 1;
  if (![4, 8, 12].includes(s.crowd)) s.crowd = 8;
  if (!['auto', 0, 1, 2, 3].includes(s.level as never)) s.level = 'auto';
  s.volume = Math.min(1, Math.max(0, Number(s.volume) || 0));
  s.nickname = String(s.nickname ?? '').slice(0, 12);
  let zpd = { ...base.zpd, ...(r.zpd ?? {}) };
  for (const k of KINDS) {
    const z = zpd[k] as Partial<LevelState> | undefined;
    zpd[k] = { level: clampLevel(k, z?.level ?? initialLevel(k).level), hist: Array.isArray(z?.hist) ? z.hist : [] };
  }
  const boost = r.zpdBoostV21 !== true && playedEnough(r.stats);
  if (boost) {
    // Before v2.1 several plays could never level up. Restart from the play already done.
    zpd = raiseAll(zpd, BOOST_FLOOR);
    for (const k of KINDS) zpd[k] = { ...zpd[k], hist: [] };
    s.level = 'auto';
  }
  const boostV22 = r.zpdBoostV22 !== true && (r.stats?.rounds ?? 0) >= 100;
  if (boostV22) {
    const advanced = (['word', 'peek'] as const).filter(k => zpd[k].level === 3);
    zpd = raiseAll(zpd, 3);
    for (const k of advanced) zpd[k] = { level: 4, hist: [] };
    for (const k of KINDS) zpd[k] = { ...zpd[k], hist: [] };
    s.level = 'auto';
  }
  if (migrated) {
    zpd.feed = { ...zpd.feed, hist: [] };
    if (zpd.word.level === 0) zpd.word = { ...zpd.word, hist: [] };
    if (zpd.peek.level === 0) zpd.peek = { ...zpd.peek, hist: [] };
  }
  const opened = Math.max(0, Math.floor(Number(r.opened) || 0));
  const cleanBreads = (breads: unknown, limit = BASKET_SIZE) => Array.isArray(breads) ? breads.filter(b => b &&
    SHAPES.includes(b.shape) && (!b.topping || TOPPINGS.includes(b.topping)) &&
    (!b.color || DOUGH_COLORS.includes(b.color))).slice(-limit) as Bread[] : [];
  const cleanDay = (d: DayLog): DayLog => ({ ...emptyDay(d.day), ...d, plays: { ...gameCounts(), ...d.plays },
    ...(d.rounds ? { rounds: { ...gameCounts(), ...d.rounds } } : {}) });
  const validDay = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
  const vocabulary: NonNullable<Save['vocabulary']> = {};
  for (const id of Object.keys(r.stats?.words ?? {})) {
    if (wordById(id)) vocabulary[id] = { touched: true };
  }
  for (const d of [...(Array.isArray(r.history) ? r.history : []), r.today]) {
    if (!validDay(d?.day) || !Array.isArray(d.words)) continue;
    for (const id of d.words) {
      if (!wordById(id)) continue;
      const firstDay = vocabulary[id]?.firstDay;
      if (!firstDay || d.day < firstDay) vocabulary[id] = { touched: true, firstDay: d.day };
    }
  }
  for (const [id, w] of Object.entries(r.vocabulary ?? {})) {
    if (!wordById(id) || w?.touched !== true) continue;
    const firstDay = vocabulary[id]?.firstDay;
    vocabulary[id] = {
      touched: true,
      firstDay: validDay(w.firstDay) && (!firstDay || w.firstDay < firstDay) ? w.firstDay : firstDay,
      ...(w.supported === true ? { supported: true } : {}),
      ...(w.retained === true ? { retained: true } : {}),
    };
  }
  const special = r.specialBreads;
  return rollDay({
    v: 2,
    cloudEpoch: Number.isSafeInteger(r.cloudEpoch) ? Math.max(0, r.cloudEpoch ?? 0) : 0,
    legacyBase: r.v === 2 ? Math.max(0, Number(r.legacyBase) || 0) : opened,
    v2Opened: r.v === 2 ? Math.max(0, Math.min(PRIZES.length - LEGACY_PRIZE_COUNT, Number(r.v2Opened) || 0)) : 0,
    zone: r.zone === 'forest' || r.zone === 'harbor' || r.zone === 'camp' ? r.zone : 'plaza',
    basket: cleanBreads(r.basket),
    ...(r.bakedCollection || r.todayShowcase ? { bakedCollection: cleanBreads(r.bakedCollection ?? r.todayShowcase, SHAPES.length * (TOPPINGS.length + 1) * (DOUGH_COLORS.length + 1)) } : {}),
    ...(Object.keys(vocabulary).length ? { vocabulary } : {}),
    ...(validDay(special?.day) && Number.isSafeInteger(special.count) && special.count > 0
      ? { specialBreads: { count: Math.min(99999, special.count), day: special.day } } : {}),
    ...(r.today?.day === day && r.todayShowcase ? { todayShowcase: cleanBreads(r.todayShowcase) } : {}),
    ...(r.today?.day === day && r.lastGuest && Object.hasOwn(CHIBI, r.lastGuest) ? { lastGuest: r.lastGuest } : {}),
    settings: s,
    opened,
    zpd,
    recentWords: Array.isArray(r.recentWords) ? r.recentWords.slice(-30) : [],
    today: r.today && typeof r.today.day === 'string' ? cleanDay(r.today) : base.today,
    playTime: r.playTime?.day === day && [r.playTime.usedMs, r.playTime.budgetMs, r.playTime.wakes]
      .every(n => Number.isFinite(n) && n >= 0) ? { ...r.playTime, warned: r.playTime.warned === true } : base.playTime,
    ...(migrated || r.migrationNotice === true ? { migrationNotice: true } : {}),
    ...(r.pendingCapsule === true ? { pendingCapsule: true, ...(r.capsuleDeferred === true ? { capsuleDeferred: true } : {}), ...(Number.isSafeInteger(r.queuedCapsules) && r.queuedCapsules! > 0 ? { queuedCapsules: r.queuedCapsules } : {}) } : {}),
    zpdBoostV21: true,
    ...(boostV22 || r.zpdBoostV22 === true ? { zpdBoostV22: true } : {}),
    ...(Number.isInteger(r.plazaPickup) ? { plazaPickup: Math.max(0, Math.min(3, r.plazaPickup!)) } : {}),
    history: Array.isArray(r.history) ? r.history.filter(d => d && typeof d.day === 'string').slice(-14).map(cleanDay) : [],
    ...(r.stats && typeof r.stats === 'object' ? { stats: { ...emptyStats(), ...r.stats, kinds: { ...gameCounts(), ...r.stats.kinds } } } : {}),
  }, day);
}

export function loadSave(storage: (Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem'>>) | undefined = globalThis.localStorage, day = dayKey()): Save {
  try {
    const read = (key: string) => {
      const raw = storage?.getItem(key);
      if (!raw) return undefined;
      try { return JSON.parse(raw); } catch { return undefined; }
    };
    const current = read(KEY);
    if (current?.v === 2 || current?.v === 1) return sanitize(current, day);
    const old = read(LEGACY_SAVE_KEY);
    const migrated = sanitize(old, day);
    if (old?.v === 1) {
      try { storage?.setItem?.(KEY, JSON.stringify(migrated)); } catch { /* keep the original save */ }
    }
    return migrated;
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

export const WORK_SETS_KEY = 'iokun-work-sets';
export function loadWorkSets(storage: Pick<Storage, 'getItem'> = localStorage) {
  try { return storage.getItem(WORK_SETS_KEY) !== 'off'; }
  catch { return true; }
}
export function storeWorkSets(enabled: boolean, storage: Pick<Storage, 'setItem'> = localStorage) {
  try { storage.setItem(WORK_SETS_KEY, enabled ? 'on' : 'off'); }
  catch { /* storage unavailable: keep the setting in memory */ }
}
