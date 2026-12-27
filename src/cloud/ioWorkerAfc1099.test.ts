// @vitest-environment node
// v2.1 against the family Worker that is deployed today (mojikazu-family-woff afc1099):
// every push this PWA can make — doc, view and cards — passes the Worker's own
// validators, so the release needs no Worker deploy and can never meet an HTTP 400.
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { CloudSave } from './client';
import { fakeCloud } from './fakeServer';
import { CLOUD_LEVEL_MAX, fromDoc, ioAdapter, ioCard, ioView, toDoc } from './ioCloud';
import { IO_DOC_V2_MAX_BYTES, IO_VIEW_MAX_BYTES, isIoDoc2, isIoView, readCard } from './fixtures/ioWorkerAfc1099';
import { WORDS } from '../logic/catalog';
import { LEVEL_RANGE, type GameKind } from '../logic/zpd';
import { dayKey, freshSave, loadSave, noteCount, noteRound, noteWord, rollDay, SAVE_KEY, storeSave, visitZone, type Save } from '../logic/save';

const KINDS = Object.keys(LEVEL_RANGE) as GameKind[];
const bytes = (v: unknown) => new TextEncoder().encode(JSON.stringify(v)).length;

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), map: m };
}
function ipad(cloud: ReturnType<typeof fakeCloud>) {
  const storage = memoryStorage();
  const client = new CloudSave(ioAdapter({ safe: () => true, applied: () => {} }, storage), cloud.origin,
    { indexedDB: new IDBFactory(), fetch: cloud.fetch });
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
    stats: { words: { w_dog: 3 }, feed: { 1: 59, 2: 0, 3: 0, 4: 0 }, rounds: 175, repeats: 0,
      kinds: { word: 24, feed: 59, peek: 45, match: 14, wash: 8, bake: 14, ride: 11 } },
  } as Save;
}

describe('deployed family Worker afc1099 accepts every v2.1 push', () => {
  it('keeps L4 on the device while the cloud copy carries the Worker’s L3 ceiling for word and peek', () => {
    const day = '2026-12-27';
    let s = WORDS.reduce((save, w) => noteWord(save, w.id), freshSave(day));
    s = visitZone(visitZone(s, 'forest', true), 'camp', true);
    for (const n of [1, 2, 3, 4]) s = noteCount(noteRound(s, 'feed', true, n), n);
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
      expect(readCard('io', ioCard(doc, day))).toEqual(ioCard(doc, day));
      const back = fromDoc(doc, s, day);
      expect(back.zpd.word.level).toBe(4);
      expect(back.zpd.peek.level).toBe(4);
      expect(back.zpd.feed.level).toBe(4);
    }
    // the Worker really refuses the raw L4 values, which is why they are never sent
    const doc = toDoc(s, 2);
    for (const k of Object.keys(CLOUD_LEVEL_MAX) as GameKind[]) {
      expect(isIoDoc2({ ...doc, zpd: { ...doc.zpd, [k]: { level: 4, hist: [] } } }), k).toBe(false);
    }
    // a real step down on another iPad still arrives
    const lowered = { ...doc, zpd: { ...doc.zpd, peek: { level: 2, hist: [] } } };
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

  it('lifts the stuck production save once and spreads it through the cloud without a single refused push', async () => {
    const cloud = fakeCloud();
    cloud.supportIoSchema(2);
    // the cloud still holds the stuck levels written by the previous version
    const stale = toDoc(stuckSave(), 2);
    expect(isIoDoc2(stale)).toBe(true);
    const a = ipad(cloud), b = ipad(cloud);
    await a.login(); await b.login();
    cloud.slots.set('io', { resetEpoch: 0, revision: 1, doc: structuredClone(stale) as never, manifest: {}, applied: {}, updatedAt: Date.now() - 60_000 });
    // iPad A had synced that copy with the previous version (its shadow is the stale doc)
    a.storage.setItem(SAVE_KEY, JSON.stringify({ ...stuckSave(), zpdBoostV21: true }));
    expect((await a.client.sync('io')).state).toBe('synced');
    expect(a.save.zpd.word.level).toBe(0);
    // the previous version's save as it is on the iPad when v2.1 arrives
    a.storage.setItem(SAVE_KEY, JSON.stringify({ ...stuckSave(), cloudEpoch: a.save.cloudEpoch }));
    // v2.1 starts: the save is lifted, written back and committed (App does this once at start)
    a.play(s => s);
    expect((await a.client.sync('io')).state).toBe('synced');
    const levels = (s: Save) => Object.fromEntries(KINDS.map(k => [k, s.zpd[k].level]));
    const lifted = { word: 2, feed: 2, peek: 2, match: 2, wash: 2, bake: 2, ride: 2 };
    expect(levels(a.save)).toEqual(lifted);
    expect((cloud.slots.get('io')!.doc as { zpd: Save['zpd'] }).zpd.word.level).toBe(2);
    // a brand-new iPad receives the lifted levels, and syncing back never restores the old ones
    expect((await b.client.syncBeforeStart('io', 1500)).state).toBe('synced');
    expect(levels(b.save)).toEqual(lifted);
    b.play(s => ({ ...s, zpd: { ...s.zpd, feed: { level: 3, hist: [] } } }));
    await b.client.sync('io'); await a.client.sync('io');
    expect(a.save.zpd.feed.level).toBe(3);
    expect(a.save.zpd.word.level).toBe(2);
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
