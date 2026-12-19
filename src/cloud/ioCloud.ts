// いおくんのパンやさん ⇄ family cloud (slot "io").
// The cloud document holds progress only: capsules, adaptive levels, the
// parent's daily rules, 14 days of play and cumulative counts. Photos (separate
// IndexedDB store, src/photo), the nickname and sound settings never enter it:
// this module does not import src/photo and builds the document field by field.
import { CloudSave, type CloudAdapter, type Doc } from './client';
import type { Rules } from './merge3';
import { WORDS } from '../logic/catalog';
import { dayKey, emptyDay, emptyStats, sanitizeSave, SAVE_KEY, type DayLog, type Save, type Stats } from '../logic/save';
import type { GameKind } from '../logic/zpd';

export const FAMILY_ORIGIN = 'https://mojikazu-family-woff.kichijoji-osaki-clinic.workers.dev';
type Shared = Pick<Save['settings'], 'sessionsPerDay' | 'level' | 'nextUp'>;
export type IoDoc = {
  v: 1; epoch: number; opened: number; zpd: Save['zpd']; recentWords: string[];
  settings: Shared; days: Record<string, DayLog>; stats: Stats;
};
export const ioRules: Rules = [
  ['epoch', 'max'],
  ['opened', 'add'],                 // capsules opened on every device all count (fixed prize order)
  ['zpd.*', 'lww'],                  // a 2-year-old's level may go down: newest activity wins, never max
  ['recentWords', 'lww'],
  ['settings.*', 'lww'],
  ['days.*.sessions', 'add'], ['days.*.plays.*', 'add'], ['days.*.found', 'add'], ['days.*.rounds.*', 'add'],
  ['days.*.prizes', 'add'], ['days.*.ff.*', 'add'], ['days.*.rep', 'add'],
  ['days.*.asleep', 'or'],           // おやすみ continues on another device the same day
  ['days.*.words', 'union'], ['days.*.counts', 'lww'], ['days.*.day', 'lww'],
  ['stats.words.*', 'add'], ['stats.feed.*', 'add'], ['stats.kinds.*', 'add'], ['stats.rounds', 'add'], ['stats.repeats', 'add'],
];
const KINDS: GameKind[] = ['word', 'feed', 'peek'];
const catOf = new Map(WORDS.map(w => [w.id, w.cat]));

export function toDoc(save: Save): IoDoc {
  const days: Record<string, DayLog> = {};
  for (const d of [...save.history, save.today]) days[d.day] = structuredClone(d);
  const {sessionsPerDay, level, nextUp} = save.settings;
  return {v: 1, epoch: 0, opened: save.opened, zpd: structuredClone(save.zpd), recentWords: [...save.recentWords],
    settings: {sessionsPerDay, level, nextUp}, days, stats: structuredClone(save.stats ?? emptyStats())};
}
export function fromDoc(doc: IoDoc, local: Save, day = dayKey()): Save {
  const days = Object.values(doc.days).filter(d => d && typeof d.day === 'string').sort((a, b) => a.day < b.day ? -1 : 1);
  const today = { ...(days.find(d => d.day === day) ?? emptyDay(day)) };
  const history = days.filter(d => d.day < day && (d.sessions || d.words.length || d.counts.length || d.found ||
    d.rounds?.word || d.rounds?.feed || d.rounds?.peek)).slice(-14);
  // v1 only carries a boolean. A new local grant cannot identify the generation
  // of a remote lock, so it owns this device's bedtime for the rest of this day.
  if (local.playTime.day === day) {
    if (local.playTime.lockGen === local.playTime.wakes) today.asleep = true;
    else if (local.playTime.wakes > 0) today.asleep = false;
  }
  const merged = {...local, v: 1 as const, opened: doc.opened, zpd: doc.zpd, recentWords: doc.recentWords.slice(-30),
    settings: {...local.settings, ...doc.settings}, today, history, stats: doc.stats};
  return sanitizeSave(merged, day);
}
const isDoc = (d: Doc): d is IoDoc & Doc => d.v === 1 && typeof d.opened === 'number' && !!d.days && typeof d.days === 'object' && !!d.zpd;

export function ioManifest(doc: IoDoc): Record<string, number> {
  const s = doc.stats ?? emptyStats();
  return {opened: doc.opened, rounds: s.rounds, 'kinds.word': s.kinds.word, 'kinds.feed': s.kinds.feed, 'kinds.peek': s.kinds.peek,
    words: Object.keys(s.words).length, repeats: s.repeats};
}
export function ioCard(doc: IoDoc, day: string) {
  const d = doc.days[day];
  if (!d) return null;
  const r = {word: 0, feed: 0, peek: 0, ...d.rounds};
  const events = r.word + r.feed + r.peek;
  if (!events) return null;
  const cats: Record<string, number> = {};
  for (const id of d.words) { const c = catOf.get(id); if (c) cats[c] = (cats[c] ?? 0) + 1; }
  const smooth = Object.entries(d.ff ?? {}).filter(([, n]) => n > 0).map(([k]) => Number(k)).filter(n => n >= 1 && n <= 3);
  return {v: 1, day, events, sessions: d.sessions, word: r.word, feed: r.feed, peek: r.peek,
    words: Math.min(40, new Set(d.words.filter(w => catOf.has(w))).size), cats,
    feedMax: Math.min(4, Math.max(0, ...d.counts.filter(n => Number.isInteger(n) && n > 0))),
    feedSmooth: smooth.length ? Math.max(...smooth) : 0, prizes: d.prizes ?? 0, found: d.found, repeats: d.rep ?? 0};
}
export function ioView(doc: IoDoc, today = dayKey()) {
  const s = doc.stats ?? emptyStats();
  const words: Record<string, number> = {};
  for (const [id, n] of Object.entries(s.words)) if (catOf.has(id) && Number.isSafeInteger(n) && n > 0) words[id] = n;
  const days = Object.values(doc.days).filter(d => d.day <= today).sort((a, b) => a.day < b.day ? -1 : 1).slice(-14).map(d => {
    const r = {word: 0, feed: 0, peek: 0, ...d.rounds};
    return {day: d.day, sessions: d.sessions, word: r.word || d.plays.word, feed: r.feed || d.plays.feed, peek: r.peek || d.plays.peek,
      words: Math.min(40, new Set(d.words.filter(w => catOf.has(w))).size), asleep: !!d.asleep};
  });
  const level = (k: GameKind) => Math.max(0, Math.min(4, doc.zpd[k]?.level ?? 0));
  return {version: 1, asOf: today, opened: doc.opened, words,
    feed: {1: s.feed[1] ?? 0, 2: s.feed[2] ?? 0, 3: s.feed[3] ?? 0, 4: s.feed[4] ?? 0},
    levels: {word: level('word'), feed: level('feed'), peek: level('peek')},
    kinds: Object.fromEntries(KINDS.map(k => [k, s.kinds[k] ?? 0])), days};
}

export function ioAdapter(hooks: {safe: () => boolean; applied: (save: Save) => void},
  storage: Pick<Storage, 'getItem'|'setItem'> = globalThis.localStorage): CloudAdapter {
  const parse = (raw: string|null) => sanitizeSave(raw ? JSON.parse(raw) : undefined, dayKey());
  return {
    app: 'io', slots: ['io'], schemaV: 1, rules: ioRules,
    read() {
      const raw = storage.getItem(SAVE_KEY);
      if (raw === null) return {doc: null, token: null};
      try { return {doc: toDoc(parse(raw)) as unknown as Doc, token: raw}; } catch { return {doc: null, token: raw}; }
    },
    write(_slot, doc, token) {
      if (storage.getItem(SAVE_KEY) !== token || !isDoc(doc)) return false;
      const next = fromDoc(doc as unknown as IoDoc, parse(token));
      try { storage.setItem(SAVE_KEY, JSON.stringify(next)); } catch { return false; }
      hooks.applied(next);
      return true;
    },
    epoch: d => Number(d.epoch) || 0,
    validate: (_s, d) => isDoc(d),
    manifest: d => ioManifest(d as unknown as IoDoc),
    cards(_s, d) {
      const doc = d as unknown as IoDoc, today = dayKey(), y = new Date(Date.now() - 86_400_000);
      return [ioCard(doc, dayKey(y)), ioCard(doc, today)].filter(Boolean) as never;
    },
    view: (_s, d) => ioView(d as unknown as IoDoc),
    safe: () => hooks.safe(),
  };
}

let applyHook: (save: Save) => void = () => {};
let safeHook: () => boolean = () => false;
export const ioCloud = new CloudSave(ioAdapter({safe: () => safeHook(), applied: s => applyHook(s)}),
  (import.meta as {env?: Record<string, string|undefined>}).env?.VITE_FAMILY_SYNC_ORIGIN ?? FAMILY_ORIGIN);
export function bindIoCloud(hooks: {safe: () => boolean; applied: (save: Save) => void}) {
  safeHook = hooks.safe; applyHook = hooks.applied;
}
