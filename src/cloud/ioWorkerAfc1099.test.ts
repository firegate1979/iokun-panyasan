// @vitest-environment node
// v2.2 against the family Worker that is deployed today (mojikazu-family-woff afc1099):
// every push this PWA can make — doc, view and cards — passes the Worker's own
// validators, so the release needs no Worker deploy and can never meet an HTTP 400.
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { CloudSave } from './client';
import { fakeCloud } from './fakeServer';
import { CLOUD_LEVEL_MAX, fromDoc, ioAdapter, ioCard, ioManifest, ioRules, ioView, mergeIoDocs, toDoc } from './ioCloud';
import { IO_DOC_V2_MAX_BYTES, IO_VIEW_MAX_BYTES, isIoDoc2, isIoView, ioToday, makeIoCard2, readCard } from './fixtures/ioWorkerAfc1099';
import { WORDS } from '../logic/catalog';
import { LEVEL_RANGE, type GameKind } from '../logic/zpd';
import { dayKey, finishSession, freshSave, loadSave, loadWorkSets, noteCount, noteRound, noteWord, rollDay, SAVE_KEY, storeSave, storeWorkSets, visitZone, type Save } from '../logic/save';
import { completeCourseRound, planCourse } from '../logic/course';

const KINDS = Object.keys(LEVEL_RANGE) as GameKind[];
const bytes = (v: unknown) => new TextEncoder().encode(JSON.stringify(v)).length;

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), map: m };
}
function ipad(cloud: ReturnType<typeof fakeCloud>, fetch = cloud.fetch) {
  const storage = memoryStorage();
  const client = new CloudSave(ioAdapter({ safe: () => true, applied: () => {} }, storage), cloud.origin,
    { indexedDB: new IDBFactory(), fetch });
  return {
    client, storage,
    get save() { return loadSave(storage); },
    play(fn: (s: Save) => Save) { storeSave(fn(loadSave(storage)), storage); client.committed('io'); },
    async login() { await client.login(); cloud.approveAll(); expect(await client.checkLogin()).toBe(true); },
  };
}

/** What the deployed Worker would do with each push (cloud.ts push(): 400 on any failed check). */
function workerAccepts(push: { doc: unknown; view: unknown; cards: unknown[]; bytes: string }) {
  const body = JSON.parse(push.bytes) as { schemaV: number; view: { version: number } | null };
  const problems: string[] = [];
  if (body.schemaV === 2 && !isIoDoc2(push.doc)) problems.push('doc');
  if (body.schemaV === 2 && bytes(push.doc) > IO_DOC_V2_MAX_BYTES) problems.push('doc bytes');
  if (push.cards.length > 3) problems.push('cards');
  for (const c of push.cards) {
    const card = readCard('io', c);
    if (!card || (card as { v: number }).v !== body.schemaV) problems.push('card');
  }
  if (body.view !== null && (!isIoView(push.view) || body.view.version !== body.schemaV)) problems.push('view');
  if (body.view !== null && bytes(push.view) > IO_VIEW_MAX_BYTES) problems.push('view bytes');
  return problems;
}

/** The production save before v2.1: 175 rounds, stuck at word 0 / feed 1 / match 1 / wash 1. */
function stuckSave(day = dayKey()): Save {
  const { zpdBoostV21: _, ...s } = freshSave(day);
  return {
    ...s,
    zpd: { word: { level: 0, hist: [] }, feed: { level: 1, hist: [] }, peek: { level: 2, hist: [] }, match: { level: 1, hist: [] },
      wash: { level: 1, hist: [] }, bake: { level: 1, hist: [] }, ride: { level: 1, hist: [] } },
    stats: { words: { w_dog: 3 }, feed: { 1: 100, 2: 0, 3: 0, 4: 0 }, rounds: 338, repeats: 0,
      kinds: { word: 70, feed: 100, peek: 80, match: 20, wash: 20, bake: 28, ride: 20 } },
  } as Save;
}

describe('deployed family Worker afc1099 accepts current pushes', () => {
  it('accepts both work-set settings and builds the delivery story from the same schema', async () => {
    const cloud = fakeCloud();
    cloud.supportIoSchema(2);
    const statuses: number[] = [];
    const a = ipad(cloud, async (input, init) => {
      if (!String(input).endsWith('/save/push')) return cloud.fetch(input, init);
      const payload = JSON.parse(String(init?.body));
      const bad = workerAccepts({ ...payload, bytes: String(init?.body) });
      const response = bad.length ? Response.json({ code: 'E_SCHEMA', bad }, { status: 400 }) : await cloud.fetch(input, init);
      statuses.push(response.status);
      return response;
    });
    await a.login();
    expect(loadWorkSets(a.storage)).toBe(true);
    for (const enabled of [true, false]) {
      storeWorkSets(enabled, a.storage);
      a.play(s => {
        if (!enabled) return finishSession([1, 2, 3, 4].reduce(save => noteRound(save, 'feed', true, 1), s), 'feed');
        const course = planCourse(s, 'feed', false);
        return course.reduce((save, k, i) => {
          const played = completeCourseRound(noteRound(save, k, true, 1), course, i);
          return k === 'ride' ? { ...visitZone(played, 'forest', true), zone: save.zone } : played;
        }, s);
      });
      expect((await a.client.sync('io')).state).toBe('synced');
      expect(loadWorkSets(a.storage)).toBe(enabled);
      const push = cloud.pushes.at(-1)!;
      expect(push.doc.settings).toEqual({ sessionsPerDay: 1, level: 'auto', nextUp: 'none' });
      expect(push.doc.days).toHaveProperty(dayKey());
      const workerCard = makeIoCard2(push.doc, dayKey());
      expect(workerCard).toMatchObject({ dom: { bake: 1, ride: 1 }, trips: { forest: 1 } });
      expect(ioToday(workerCard).story).toContain('森のえきへ届けて');
    }
    expect(statuses).toEqual([200, 200]);
  });
  it('stores all advanced levels losslessly and clamps the report projections', () => {
    const day = '2026-12-27';
    let s = WORDS.reduce((save, w) => noteWord(save, w.id), freshSave(day));
    s = visitZone(visitZone(s, 'forest', true), 'camp', true);
    for (const n of [1, 2, 3, 4, 5, 6]) s = noteCount(noteRound(s, 'feed', true, n), Math.min(n, 5));
    s = { ...s, zpd: Object.fromEntries(KINDS.map(k => [k, { level: LEVEL_RANGE[k].max, hist: [{ day, firstTry: true }] }])) as Save['zpd'] };
    for (const schema of [1, 2]) {
      const doc = toDoc(s, schema);
      expect(doc.zpd.word?.level).toBe(3);
      if (schema === 2) {
        expect(doc.zpd.peek?.level).toBe(3);
        expect(isIoDoc2(doc)).toBe(true);
      }
      const view = ioView(doc, day);
      expect(isIoView(view)).toBe(true);
      for (const [k, n] of Object.entries(view.levels)) expect(n).toBe(CLOUD_LEVEL_MAX[k as GameKind]);
      expect(readCard('io', ioCard(doc, day))).toEqual(ioCard(doc, day));
      const back = fromDoc(doc, freshSave(day), day);
      for (const k of schema === 2 ? KINDS : ['word', 'feed', 'peek'] as const) expect(back.zpd[k]).toEqual(s.zpd[k]);
    }
    const doc = toDoc(s, 2);
    for (const k of KINDS) {
      expect(isIoDoc2({ ...doc, zpd: { ...doc.zpd, [k]: { level: LEVEL_RANGE[k].max, hist: [] } } }), k).toBe(false);
    }
    const lowered = toDoc({ ...s, zpd: { ...s.zpd, peek: { level: 2, hist: [] } } }, 2);
    expect(fromDoc(lowered, s, day).zpd.peek.level).toBe(2);
  });

  it('accepts sharing counts of four and the full retained history', () => {
    const now = Date.now();
    const date = (n: number) => dayKey(new Date(now - n * 86_400_000));
    let full = freshSave(date(14));
    for (let n = 14; n >= 0; n--) {
      full = rollDay(full, date(n));
      for (const w of WORDS) full = noteWord(full, w.id);
      for (let i = 0; i < 50; i++) full = noteCount(full, (i % 4) + 1);
      for (const k of KINDS) full = noteRound(full, k, true, 4);
    }
    const doc = toDoc(full, 2);
    expect(isIoDoc2(doc)).toBe(true);
    expect(isIoView(ioView(doc))).toBe(true);
    for (const n of [2, 1, 0]) expect(readCard('io', ioCard(doc, date(n)))).not.toBeNull();
  });

  it('joins the migration flag without losing upper levels from a second v2.2 device', () => {
    const local = freshSave();
    local.zpd.feed.level = 6;
    const migrated = freshSave();
    migrated.zpdBoostV22 = true;
    migrated.zpd.feed.level = 3;
    const localDoc = toDoc(local, 2), migratedDoc = toDoc(migrated, 2);
    const joined = mergeIoDocs(undefined, localDoc, migratedDoc, { rules: ioRules, preferLocal: false });
    expect(isIoDoc2(joined)).toBe(true);
    const save = fromDoc(joined, freshSave());
    expect(save.zpdBoostV22).toBe(true);
    expect(save.zpd.feed.level).toBe(6);
  });

  it('migrates 338 rounds, syncs all advanced levels, merges old writes, and reflects an intentional demotion', async () => {
    const cloud = fakeCloud();
    cloud.supportIoSchema(2);
    // the cloud still holds the stuck levels written by the previous version
    const before = stuckSave();
    before.zpd.word.level = 3;
    before.zpd.peek.level = 3;
    const stale = { ...toDoc(before, 2), zpd: before.zpd };
    expect(isIoDoc2(stale)).toBe(true);
    const a = ipad(cloud), b = ipad(cloud);
    await a.login(); await b.login();
    cloud.slots.set('io', { resetEpoch: 0, revision: 1, doc: structuredClone(stale) as never, manifest: {}, applied: {}, updatedAt: Date.now() - 60_000 });
    a.storage.setItem(SAVE_KEY, JSON.stringify({ ...before, zpdBoostV21: true }));
    a.play(s => s);
    expect((await a.client.sync('io')).state).toBe('synced');
    const levels = (s: Save) => Object.fromEntries(KINDS.map(k => [k, s.zpd[k].level]));
    const lifted = { word: 4, feed: 3, peek: 4, match: 3, wash: 3, bake: 3, ride: 3 };
    expect(levels(a.save)).toEqual(lifted);
    expect(a.save.zpdBoostV22).toBe(true);
    expect((await b.client.syncBeforeStart('io', 1500)).state).toBe('synced');
    expect(levels(b.save)).toEqual(lifted);
    const advanced = { ...a.save.zpd };
    for (const k of KINDS) advanced[k] = { level: LEVEL_RANGE[k].max, hist: [] };
    a.play(s => ({ ...s, zpd: advanced }));
    expect((await a.client.sync('io')).state).toBe('synced');
    // A still-open older app publishes clamped levels and a real extra round.
    const slot = cloud.slots.get('io')!;
    const oldCore = toDoc(noteRound(a.save, 'feed', true, 4), 2);
    for (const k of KINDS) oldCore.zpd[k] = { level: CLOUD_LEVEL_MAX[k], hist: [] };
    slot.doc = oldCore;
    slot.manifest = ioManifest(oldCore);
    slot.revision++;
    slot.updatedAt = Date.now() + 1000;
    expect((await a.client.sync('io')).state).toBe('synced');
    expect((await b.client.sync('io')).state).toBe('synced');
    expect(a.save.zpd).toEqual(advanced);
    expect(b.save.zpd).toEqual(advanced);
    expect(a.save.stats?.rounds).toBe(339);
    expect(b.save.stats?.rounds).toBe(339);
    expect(b.save.zpdBoostV22).toBe(true);
    b.play(s => ({ ...s, zpd: { ...s.zpd, feed: { level: 4, hist: [] }, word: { level: 2, hist: [] } } }));
    expect((await b.client.sync('io')).state).toBe('synced');
    expect((await a.client.sync('io')).state).toBe('synced');
    expect(a.save.zpd.feed.level).toBe(4);
    expect(a.save.zpd.word.level).toBe(2);
    expect(a.save.zpdBoostV22).toBe(true);
    expect(cloud.pushes.length).toBeGreaterThan(1);
    for (const p of cloud.pushes) expect(workerAccepts(p)).toEqual([]);
  });

  it('a schema-1 (legacy) push of a lifted save is accepted too', async () => {
    const cloud = fakeCloud();
    const a = ipad(cloud);
    await a.login();
    a.storage.setItem(SAVE_KEY, JSON.stringify({ ...stuckSave(), zpd: { ...stuckSave().zpd, word: { level: 4, hist: [] } } }));
    a.play(s => ({ ...s, zpd: { ...s.zpd, peek: { level: 4, hist: [] } } }));
    expect((await a.client.sync('io')).state).toBe('synced');
    expect(cloud.pushes).toHaveLength(1);
    expect(workerAccepts(cloud.pushes[0])).toEqual([]);
    expect(a.save.zpd.word.level).toBe(4);
    expect(a.save.zpd.peek.level).toBe(4);
  });
});
