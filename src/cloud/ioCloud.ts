// The transport allowlist contains only progress, fixed IDs and shared preferences.
import { flushPicnic } from '../picnic/local';
import { CloudSave, type CloudAdapter, type Doc } from './client';
import { merge3, type MergeOptions, type Rules } from './merge3';
import { LEGACY_PRIZE_COUNT, PRIZES } from '../logic/gacha';
import { LEVEL_RANGE, type GameKind, type LevelState } from '../logic/zpd';
import { LEGACY_WORDS, WORDS } from '../logic/catalog';
import { dayKey, dayProgress, emptyDay, emptyStats, gameCounts, hasProgress, KINDS, LEGACY_SAVE_KEY,
  sanitizeSave, DEFAULT_SETTINGS, SAVE_KEY, type DayLog, type Save, type Stats } from '../logic/save';

export const FAMILY_ORIGIN = 'https://mojikazu-family-woff.kichijoji-osaki-clinic.workers.dev';
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const OLD = ['word', 'feed', 'peek'] as const;
const NEW = ['match', 'wash', 'bake', 'ride'] as const;
const zoneKeys = ['plaza', 'forest', 'harbor', 'camp'] as const;
const tripKeys = ['forest', 'harbor', 'camp'] as const;
const cats = new Map(WORDS.map(w => [w.id, w.cat]));
const oldIds = new Set(LEGACY_WORDS.map(w => w.id));
const wordIndex = new Map(WORDS.map((w, i) => [w.id, i]));
const sum = (obj: Record<string, number>) => Object.values(obj).reduce((a, b) => a + b, 0);
const count = (value: unknown, max = 1e7) => typeof value === 'number' && Number.isFinite(value) ?
  Math.max(0, Math.min(max, Math.floor(value))) : 0;
const select = <K extends string, V>(keys: readonly K[], fn: (key: K) => V) =>
  Object.fromEntries(keys.map(key => [key, fn(key)])) as Record<K, V>;
const games = (schema: number) => schema === 2 ? KINDS : OLD;
const uniqueWords = (ids: string[], schema: number) =>
  [...new Set(ids.filter(id => schema === 2 ? cats.has(id) : oldIds.has(id)))];
/** afc1099 strictly validates core as well as the report projections. */
export const CLOUD_LEVEL_MAX = { word: 3, feed: 4, peek: 3, match: 4, wash: 4, bake: 4, ride: 4 } as const;

// The first history slot can carry a v2.2 level and migration flag in the
// existing Outcome format. The reserved dates precede all playable history.
// Decode before adapting: this entry is never a round or part of a report.
const META_DAY = '1901-01-0';
const isMeta = (day: string) => /^1901-01-0[1-7]$/.test(day);
function decodeLevel(kind: GameKind, state: LevelState) {
  const marker = state.hist[0];
  const hist = state.hist.filter(outcome => !isMeta(outcome.day));
  if (!marker || !isMeta(marker.day)) return { state: { ...state, hist }, tagged: false, boosted: false };
  const level = Number(marker.day.at(-1)) - 1;
  const range = LEVEL_RANGE[kind];
  const tagged = level >= range.min && level <= range.max && state.level === Math.min(level, CLOUD_LEVEL_MAX[kind]);
  return { state: { level: tagged ? level : state.level, hist }, tagged, boosted: marker.firstTry };
}

function encodeLevel(kind: GameKind, state: LevelState, boosted: boolean): LevelState {
  return { level: Math.min(state.level, CLOUD_LEVEL_MAX[kind]),
    hist: [{ day: META_DAY + (state.level + 1), firstTry: boosted }, ...state.hist.slice(-7)] };
}

const hasBoost = (doc: IoDoc) => games(doc.v).some(k => {
  const state = doc.zpd[k];
  return state && decodeLevel(k, state).boosted;
});

type Shared = Pick<Save['settings'], 'sessionsPerDay' | 'level' | 'nextUp'>;
export type IoDoc = {
  v: 1 | 2; epoch: number; opened: number; zpd: Partial<Save['zpd']>; recentWords: string[];
  settings: Shared; days: Record<string, DayLog>; stats: Stats; legacyBase?: number; v2Opened?: number;
};

export const ioRules: Rules = [
  ['v', 'max'], ['epoch', 'max'], ['opened', 'add'], ['legacyBase', 'max'], ['v2Opened', 'add'],
  ['zpd.*', 'lww'], ['recentWords', 'lww'], ['settings.*', 'lww'],
  ['days.*.sessions', 'add'], ['days.*.plays.*', 'add'], ['days.*.found', 'add'], ['days.*.rounds.*', 'add'],
  ['days.*.prizes', 'add'], ['days.*.ff.*', 'add'], ['days.*.rep', 'add'],
  ['days.*.asleep', 'or'], ['days.*.grant', 'max'], ['days.*.lockGen', 'max'], ['days.*.usedSec', 'add'],
  ['days.*.visits.*', 'add'], ['days.*.trips.*', 'add'],
  ['days.*.words', 'union'], ['days.*.counts', 'lww'], ['days.*.day', 'lww'],
  ['stats.words.*', 'add'], ['stats.feed.*', 'add'], ['stats.kinds.*', 'add'], ['stats.rounds', 'add'], ['stats.repeats', 'add'],
];

function projectDay(d: DayLog, schema: number): DayLog {
  const v2 = schema === 2;
  const plays = select(games(schema), k => count(d.plays?.[k])) as DayLog['plays'];
  const rounds = select(games(schema), k => count(d.rounds?.[k])) as DayLog['rounds'];
  return {
    day: d.day, sessions: count(d.sessions - (v2 ? 0 : ((d.plays?.match ?? 0) + (d.plays?.wash ?? 0)))),
    asleep: v2 && d.grant !== undefined ? (d.lockGen ?? -1) >= d.grant : !!d.asleep,
    plays, words: uniqueWords(d.words, schema), counts: d.counts.filter(n => Number.isInteger(n) && n >= 1).slice(-50).map(n => Math.min(n, 4)),
    found: count(d.found), rounds, prizes: count(d.prizes), rep: count(d.rep),
    ff: select(['1','2','3','4'], k => count(d.ff?.[k])),
    ...(v2 ? {
      visits: select(zoneKeys, k => count(d.visits?.[k])), trips: select(tripKeys, k => count(d.trips?.[k])),
      usedSec: count(d.usedSec, 86400), grant: count(d.grant), lockGen: d.lockGen === undefined ? (d.asleep ? 0 : -1) : Math.max(-1, d.lockGen),
    } : {}),
  };
}

function project(doc: IoDoc, schema: number): IoDoc {
  const v = schema === 2 ? 2 : 1;
  const stats = doc.stats ?? emptyStats();
  const kinds = select(games(v), k => count(stats.kinds?.[k])) as Stats['kinds'];
  const zpd = select(games(v), k => {
    const state = doc.zpd[k], range = LEVEL_RANGE[k];
    return { level: Math.max(range.min, count(state?.level ?? range.start, CLOUD_LEVEL_MAX[k])),
      hist: (state?.hist ?? []).filter(o => DATE.test(o.day) && typeof o.firstTry === 'boolean').slice(-8)
        .map(o => ({ day: o.day, firstTry: o.firstTry })) };
  });
  const shared = doc.settings ?? DEFAULT_SETTINGS;
  const settings: Shared = {
    sessionsPerDay: [0, 1, 2, 3, 5].includes(shared.sessionsPerDay) ? shared.sessionsPerDay : DEFAULT_SETTINGS.sessionsPerDay,
    level: ['auto', 0, 1, 2, 3].includes(shared.level) ? shared.level : DEFAULT_SETTINGS.level,
    nextUp: ['none', 'bath', 'meal', 'bed'].includes(shared.nextUp) ? shared.nextUp : DEFAULT_SETTINGS.nextUp,
  };
  const result: IoDoc = {
    v, epoch: count(doc.epoch, Number.MAX_SAFE_INTEGER), opened: count(doc.opened, 99999), zpd, recentWords: uniqueWords(doc.recentWords, v).slice(-30),
    settings, days: {},
    stats: { words: select(uniqueWords(Object.keys(stats.words), v), id => count(stats.words[id])), kinds,
      feed: select(['1','2','3','4'] as const, k => count(stats.feed[k])), rounds: sum(kinds), repeats: count(stats.repeats) },
    ...(v === 2 ? { legacyBase: count(doc.legacyBase, 99999), v2Opened: count(doc.v2Opened, PRIZES.length - LEGACY_PRIZE_COUNT) } : {}),
  };
  const limit = v === 2 ? 48 * 1024 : 24 * 1024;
  for (const date of Object.keys(doc.days).filter(date => DATE.test(date) && doc.days[date].day === date).sort().slice(-15).reverse()) {
    result.days[date] = projectDay(doc.days[date], v);
    if (new TextEncoder().encode(JSON.stringify(result)).length > limit) {
      delete result.days[date];
      break;
    }
  }
  return result;
}

export function toDoc(save: Save, schema = 1): IoDoc {
  const days = Object.fromEntries([...save.history, dayProgress(save.today, save.playTime)].map(d => [d.day, d]));
  const { sessionsPerDay, level, nextUp } = save.settings;
  return project({ v: 2, epoch: save.cloudEpoch, opened: save.opened, legacyBase: save.legacyBase, v2Opened: save.v2Opened,
    zpd: select(KINDS, k => encodeLevel(k, save.zpd[k], save.zpdBoostV22 === true)),
    recentWords: save.recentWords, settings: { sessionsPerDay, level, nextUp }, days, stats: save.stats ?? emptyStats() }, schema);
}

export function mergeIoDocs(shadow: IoDoc | undefined, local: IoDoc, remote: IoDoc, options: MergeOptions): IoDoc {
  const merged = merge3(shadow, local, remote, options);
  const localBoost = hasBoost(local), remoteBoost = hasBoost(remote);
  const zpd = select(games(merged.v), k => {
    const l = local.zpd[k], r = remote.zpd[k], m = merged.zpd[k];
    if (!l || !r || !m) return m ?? l ?? r;
    const left = decodeLevel(k, l), right = decodeLevel(k, r);
    if (localBoost !== remoteBoost) {
      const migrated = localBoost ? left : right;
      const other = localBoost ? right : left;
      // A v2.2 device can play the upper levels before it reads the save that
      // qualifies for the migration. Keep that progress when the two meet.
      const keep = other.tagged && other.state.level >= 5 && other.state.level > migrated.state.level;
      return encodeLevel(k, (keep ? other : migrated).state, true);
    }
    if (left.tagged !== right.tagged) {
      const newer = left.tagged ? left : right;
      const plain = left.tagged ? right : left;
      if (newer.state.level > CLOUD_LEVEL_MAX[k] || plain.state.level === newer.state.level || localBoost) {
        return encodeLevel(k, newer.state, localBoost);
      }
    }
    return m;
  });
  const settings = localBoost === remoteBoost ? merged.settings
    : { ...merged.settings, level: (localBoost ? local : remote).settings.level };
  return { ...merged, zpd, settings };
}

export function fromDoc(doc: IoDoc, local: Save, day = dayKey()): Save {
  const v2 = doc.v === 2;
  const localDays = new Map([...local.history, local.today].map(d => [d.day, d]));
  const days = v2 && doc.epoch > local.cloudEpoch ? new Map<string, DayLog>() : new Map(localDays);
  for (const remote of Object.values(doc.days)) {
    const previous = localDays.get(remote.day) ?? emptyDay(remote.day);
    if (v2) {
      days.set(remote.day, { ...remote, asleep: (remote.lockGen ?? -1) >= (remote.grant ?? 0) });
    } else {
      const extraPlays = select(NEW, k => previous.plays[k] ?? 0);
      days.set(remote.day, {
        ...previous, ...remote, sessions: remote.sessions + extraPlays.match + extraPlays.wash,
        plays: { ...gameCounts(), ...remote.plays, ...extraPlays },
        rounds: { ...gameCounts(), ...remote.rounds, ...select(NEW, k => previous.rounds?.[k] ?? 0) },
        words: [...new Set([...remote.words, ...previous.words.filter(w => !oldIds.has(w))])],
      });
    }
  }
  const today = { ...(days.get(day) ?? emptyDay(day)) };
  const history = [...days.values()].filter(d => d.day < day && hasProgress(d)).sort((a, b) => a.day.localeCompare(b.day)).slice(-14);
  const time = local.playTime;
  if (!v2 && time.day === day) {
    if (time.lockGen === time.wakes) today.asleep = true;
    else if (time.wakes > 0) today.asleep = false;
  }
  const playTime = v2 ? { ...time, syncedUsedMs: time.usedMs,
    budgetMs: (today.grant ?? 0) > time.wakes ? Math.max(time.usedMs, time.budgetMs) : time.budgetMs,
    wakes: today.grant ?? 0, lockGen: today.asleep ? today.lockGen : undefined } : time;
  const stats = emptyStats(), remote = doc.stats ?? stats;
  const kinds = { ...stats.kinds, ...remote.kinds, ...(!v2 ? select(NEW, k => local.stats?.kinds[k] ?? 0) : {}) };
  return sanitizeSave({
    ...local, cloudEpoch: doc.epoch, opened: doc.opened, ...(v2 ? { legacyBase: doc.legacyBase, v2Opened: doc.v2Opened } : {}),
    zpd: select(KINDS, k => {
      const cloud = doc.zpd[k];
      if (!cloud) return local.zpd[k];
      const { state, tagged } = decodeLevel(k, cloud);
      if (!tagged && doc.epoch === local.cloudEpoch && local.zpd[k].level > CLOUD_LEVEL_MAX[k] &&
          (state.level === CLOUD_LEVEL_MAX[k] || local.zpd[k].level >= 5)) return local.zpd[k];
      return state;
    }),
    zpdBoostV22: hasBoost(doc) || doc.epoch === local.cloudEpoch && local.zpdBoostV22,
    playTime,
    recentWords: [...new Set([...(!v2 ? local.recentWords.filter(id => !oldIds.has(id)) : []), ...doc.recentWords])].slice(-30),
    settings: { ...local.settings, ...doc.settings }, today, history,
    stats: { ...remote, kinds, rounds: sum(kinds), words: { ...(!v2 ? Object.fromEntries(
      Object.entries(local.stats?.words ?? {}).filter(([id]) => !oldIds.has(id))) : {}), ...remote.words } },
  }, day);
}

const isDoc = (d: Doc): d is IoDoc & Doc => (d.v === 1 || d.v === 2) && typeof d.opened === 'number' &&
  !!d.days && typeof d.days === 'object' && !!d.zpd;

export function ioManifest(doc: IoDoc): Record<string, number> {
  const s = doc.stats ?? emptyStats();
  return { opened: doc.opened, rounds: s.rounds, ...Object.fromEntries(games(doc.v).map(k => [`kinds.${k}`, s.kinds[k] ?? 0])),
    words: Object.keys(s.words).length, repeats: s.repeats };
}

export function ioCard(doc: IoDoc, day: string) {
  const d = doc.days[day];
  if (!d) return null;
  const dom = select(games(doc.v), k => count(d.rounds?.[k], 999999));
  const events = count(sum(dom), 999999);
  if (!events) return null;
  const ids = uniqueWords(d.words, doc.v);
  const categories: Record<string, number> = {};
  for (const id of ids) {
    const c = cats.get(id)!;
    categories[c] = (categories[c] ?? 0) + 1;
  }
  if (doc.v === 2) return {
    v: 2, day, events, dom, words: ids.length, cats: categories,
    trips: select(tripKeys, k => count(d.trips?.[k], 999999)),
    share: count(d.counts.reduce((n, given) => n + given, 0), 999999), prizes: count(d.prizes, 999999),
    top: ids.slice(-2).map(id => wordIndex.get(id)!), minutes: Math.min(1440, Math.floor((d.usedSec ?? 0) / 60)),
  };
  const smooth = [1, 2, 3].filter(n => (d.ff?.[n] ?? 0) > 0);
  return { v: 1, day, events, sessions: count(d.sessions, 999999), word: dom.word, feed: dom.feed, peek: dom.peek,
    words: ids.length, cats: categories, feedMax: count(Math.max(0, ...d.counts), 4),
    feedSmooth: smooth.at(-1) ?? 0, prizes: count(d.prizes, 999999), found: count(d.found, 999999), repeats: count(d.rep, 999999) };
}

export function ioView(doc: IoDoc, today = dayKey()) {
  const s = doc.stats ?? emptyStats();
  const common = {
    asOf: today, opened: doc.opened,
    words: Object.fromEntries(Object.entries(s.words).filter(([id, n]) => (doc.v === 2 ? cats.has(id) : oldIds.has(id)) && n > 0)),
    feed: select(['1','2','3','4'] as const, k => s.feed[k] ?? 0),
    levels: select(games(doc.v), k => count(doc.zpd[k]?.level, CLOUD_LEVEL_MAX[k])),
    kinds: select(games(doc.v), k => s.kinds[k] ?? 0),
  };
  const days = Object.values(doc.days).filter(d => d.day <= today).sort((a, b) => a.day.localeCompare(b.day)).slice(doc.v === 2 ? -15 : -14);
  if (doc.v === 1) return { version: 1, ...common, days: days.map(d => ({
    day: d.day, sessions: d.sessions, word: d.rounds?.word || d.plays.word, feed: d.rounds?.feed || d.plays.feed,
    peek: d.rounds?.peek || d.plays.peek, words: uniqueWords(d.words, 1).length, asleep: !!d.asleep,
  })) };
  return { version: 2, ...common, days: days.map(d => ({
    day: d.day, sessions: d.sessions, dom: select(KINDS, k => d.rounds?.[k] || d.plays[k] || 0),
    words: uniqueWords(d.words, 2).length, asleep: (d.lockGen ?? -1) >= (d.grant ?? 0),
    visits: select(zoneKeys, k => d.visits?.[k] ?? 0), minutes: Math.min(1440, Math.floor((d.usedSec ?? 0) / 60)),
  })) };
}

export function ioAdapter(hooks: {safe: () => boolean; applied: (save: Save) => void},
  storage: Pick<Storage, 'getItem'|'setItem'> = globalThis.localStorage): CloudAdapter {
  const rawSave = () => storage.getItem(SAVE_KEY) ?? storage.getItem(LEGACY_SAVE_KEY);
  const parse = (raw: string|null) => sanitizeSave(raw ? JSON.parse(raw) : undefined, dayKey());
  return {
    app: 'io', slots: ['io'], schemaV: 2, rules: ioRules,
    negotiate: pull => pull.schemaV === 2 || (pull.capabilities as {ioSchema?: number} | undefined)?.ioSchema === 2 ? 2 : 1,
    normalize: (doc, schema) => isDoc(doc) ? project(doc, schema) as unknown as Doc : doc,
    merge: (s, l, r, options) => mergeIoDocs(s as unknown as IoDoc | undefined, l as unknown as IoDoc,
      r as unknown as IoDoc, options) as unknown as Doc,
    read(_slot, schema = 1) {
      const raw = rawSave();
      if (raw === null) return {doc: null, token: null};
      try { return {doc: toDoc(parse(raw), schema) as unknown as Doc, token: raw}; } catch { return {doc: null, token: raw}; }
    },
    write(_slot, doc, token) {
      if (rawSave() !== token || !isDoc(doc)) return false;
      const next = fromDoc(doc, parse(token));
      try { storage.setItem(SAVE_KEY, JSON.stringify(next)); } catch { return false; }
      hooks.applied(next);
      return true;
    },
    epoch: d => Number(d.epoch) || 0,
    validate: (_s, d) => isDoc(d),
    manifest: d => ioManifest(d as unknown as IoDoc),
    cards(_s, d) {
      // today, yesterday and the day before (the Worker accepts ≤ 3 cards from
      // that window): play synced a day or two late still reaches the report.
      const doc = d as unknown as IoDoc, now = Date.now();
      return [2, 1, 0].map(n => ioCard(doc, dayKey(new Date(now - n * 86_400_000)))).filter(Boolean) as never;
    },
    view: (_s, d) => ioView(d as unknown as IoDoc),
    safe: () => hooks.safe(),
  };
}

let applyHook: (save: Save) => void = () => {};
let safeHook: () => boolean = () => false;
const linkedAdapter = ioAdapter({safe: () => safeHook(), applied: s => applyHook(s)});
linkedAdapter.afterSync = () => { void flushPicnic(ioCloud); };
export const ioCloud = new CloudSave(linkedAdapter,
  (import.meta as {env?: Record<string, string|undefined>}).env?.VITE_FAMILY_SYNC_ORIGIN ?? FAMILY_ORIGIN);
export function bindIoCloud(hooks: {safe: () => boolean; applied: (save: Save) => void}) {
  safeHook = hooks.safe; applyHook = hooks.applied;
}
