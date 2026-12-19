// @vitest-environment node
// いおくん ⇄ family cloud: device hand-off, offline convergence, conflict
// safety and the "photos never leave the iPad" guarantee.
import { readFileSync } from 'node:fs';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { CloudSave } from './client';
import { fakeCloud } from './fakeServer';
import { isIoView, readIoCard } from './fixtures/ioWorker20f585e';
import { WORDS } from '../logic/catalog';
import { fromDoc, ioAdapter, ioCard, ioView, toDoc } from './ioCloud';
import { dayKey, freshSave, loadSave, rollDay, sleep, wake, noteCount, noteRound, noteWord, openCapsule, recordOutcome, finishSession, SAVE_KEY, storeSave, type Save } from '../logic/save';

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), map: m };
}
function ipad(cloud: ReturnType<typeof fakeCloud>) {
  const storage = memoryStorage();
  const applied: Save[] = [];
  let calm = true;
  const client = new CloudSave(ioAdapter({ safe: () => calm, applied: (s) => applied.push(s) }, storage), cloud.origin,
    { indexedDB: new IDBFactory(), fetch: cloud.fetch });
  return {
    client, storage, applied,
    get save() { return loadSave(storage); },
    play(fn: (s: Save) => Save) { storeSave(fn(loadSave(storage)), storage); client.committed('io'); },
    calm(v: boolean) { calm = v; },
    async login() { await client.login(); cloud.approveAll(); expect(await client.checkLogin()).toBe(true); },
  };
}
const round = (kind: 'word' | 'feed' | 'peek') => (s: Save) => finishSession(noteRound(recordOutcome(s, kind, true), kind, true, 1), kind);

describe('いおくん family cloud', () => {
  it('continues on iPad B what was played on iPad A (start-up pull)', async () => {
    const cloud = fakeCloud();
    const a = ipad(cloud), b = ipad(cloud);
    await a.login(); await b.login();
    a.play((s) => openCapsule(noteWord(round('word')(s), 'w-apple')));
    a.play((s) => ({ ...s, settings: { ...s.settings, nickname: 'ニックネーム', volume: 0.1, sessionsPerDay: 3 } }));
    expect((await a.client.sync('io')).state).toBe('synced');
    const r = await b.client.syncBeforeStart('io', 1500);
    expect(r).toMatchObject({ state: 'synced', changed: true });
    const s = b.save;
    expect(s.opened).toBe(1);
    expect(s.today.rounds?.word).toBe(1);
    expect(s.today.sessions).toBe(1);
    expect(s.settings.sessionsPerDay).toBe(3);     // parent rule follows the child
    expect(s.settings.nickname).not.toBe('ニックネーム'); // device-only
    expect(s.settings.volume).toBe(0.8);
    expect(b.applied.at(-1)?.opened).toBe(1);       // App state refreshed
  });

  it('keeps both iPads’ offline play (no loss, no double count)', async () => {
    const cloud = fakeCloud();
    const a = ipad(cloud), b = ipad(cloud);
    await a.login(); await b.login();
    a.play((s) => openCapsule(round('word')(s)));
    await a.client.sync('io'); await b.client.sync('io');
    cloud.setMode('offline');
    a.play((s) => openCapsule(noteCount(round('feed')(s), 3)));
    b.play((s) => openCapsule(openCapsule(round('peek')(s))));
    expect((await b.client.sync('io')).state).toBe('offline');
    cloud.setMode('v2');
    await a.client.sync('io'); await b.client.sync('io'); await a.client.sync('io');
    for (const d of [a, b]) {
      const s = d.save;
      expect(s.opened).toBe(4);                    // 1 + 1 (A) + 2 (B)
      expect(s.today.sessions).toBe(3);
      expect(s.today.rounds).toEqual({ word: 1, feed: 1, peek: 1 });
      expect(s.stats?.rounds).toBe(3);
      expect(s.today.prizes).toBe(4);
    }
    const card = ioCard(toDoc(a.save), dayKey());
    expect(card).toMatchObject({ events: 3, word: 1, feed: 1, peek: 1, prizes: 4, feedMax: 3 });
  });

  it('does not touch a save that changed during the sync (CAS loser has no side effects)', async () => {
    const cloud = fakeCloud();
    const a = ipad(cloud), b = ipad(cloud);
    await a.login(); await b.login();
    b.play((s) => openCapsule(s));
    await b.client.sync('io');
    a.play(round('word'));
    // A finishes another round while the pull is in flight: the stale write is refused.
    cloud.onPush(() => { storeSave(round('feed')(loadSave(a.storage)), a.storage); });
    await a.client.sync('io');
    cloud.onPush(undefined);
    expect(a.save.today.rounds).toMatchObject({ word: 1, feed: 1 });
    await a.client.sync('io'); await b.client.sync('io');
    expect(a.save.opened).toBe(1);
    expect(b.save.stats?.rounds).toBe(2);
  });

  it('waits for the plaza before applying another iPad’s progress', async () => {
    const cloud = fakeCloud();
    const a = ipad(cloud), b = ipad(cloud);
    await a.login(); await b.login();
    b.play(round('word'));
    await b.client.sync('io');
    a.calm(false);
    expect((await a.client.sync('io')).state).toBe('deferred');
    expect(a.storage.map.has(SAVE_KEY)).toBe(false);
    a.calm(true);
    expect((await a.client.sync('io')).changed).toBe(true);
    expect(a.save.today.sessions).toBe(1);
  });

  it('never sends photos, the nickname or sound settings; sync code never imports src/photo', async () => {
    const cloud = fakeCloud();
    const a = ipad(cloud);
    await a.login();
    a.play((s) => ({ ...noteWord(round('word')(s), 'w-apple'), photos: [{ id: 'p1', blob: 'data:image/jpeg;base64,/9j/AAAA' }] } as unknown as Save));
    await a.client.sync('io');
    expect(cloud.pushes.length).toBeGreaterThan(0);
    for (const p of cloud.pushes) {
      expect(p.bytes).not.toMatch(/image\/jpeg|base64|blob|photo|nickname|volume|"voice"|"music"|"crowd"/i);
    }
    for (const f of ['ioCloud.ts', 'client.ts', 'merge3.ts', 'ui.tsx']) {
      const src = readFileSync(new URL('./' + f, import.meta.url), 'utf8');
      expect(src).not.toMatch(/from ['"][./]*photo/);
    }
    const view = ioView(toDoc(a.save));
    expect(JSON.stringify(view).length).toBeLessThan(16 * 1024);
    expect(view.levels).toMatchObject({ word: expect.any(Number) });
  });

  it('keeps the actual schema-1 push within the production Worker contract at full catalog and history', async () => {
    const cloud = fakeCloud();
    const a = ipad(cloud);
    await a.login();
    const now = Date.now();
    const date = (n: number) => dayKey(new Date(now - n * 86_400_000));
    let full = freshSave(date(14));
    for (let n = 14; n >= 0; n--) {
      full = rollDay(full, date(n));
      for (const w of WORDS) full = noteWord(full, w.id);
      for (let i = 0; i < 55; i++) full = noteCount(full, (i % 3) + 1);
      for (const kind of ['word', 'feed', 'peek'] as const) full = openCapsule(round(kind)(full));
    }
    a.play(() => ({ ...sleep(wake(full)), pendingCapsule: true, migrationNotice: true,
      settings: { ...full.settings, timeLimit: 30 } }));
    expect((await a.client.sync('io')).state).toBe('synced');
    expect(cloud.pushes).toHaveLength(1);
    const push = cloud.pushes[0];
    const body = JSON.parse(push.bytes);
    expect(Object.keys(body).sort()).toEqual(
      ['app', 'deviceId', 'slot', 'base', 'opSeq', 'resetEpoch', 'schemaV', 'doc', 'manifest', 'cards', 'view'].sort(),
    );
    expect(body.schemaV).toBe(1);
    expect(Buffer.byteLength(JSON.stringify(body.doc))).toBeLessThanOrEqual(24 * 1024);
    expect(Buffer.byteLength(JSON.stringify(body.view))).toBeLessThanOrEqual(16 * 1024);
    expect(push.bytes).not.toMatch(/timeLimit|budgetMs|usedMs|lockGen|wakes|migrationNotice|pendingCapsule|nap/i);
    expect(isIoView(push.view)).toBe(true);
    expect(isIoView({ ...push.view as object, timer: 20 })).toBe(false);
    expect(Object.keys(body.view.words)).toHaveLength(40);
    expect(Object.keys(body.view.kinds).sort()).toEqual(['feed', 'peek', 'word']);
    expect(body.view.days).toHaveLength(14);
    expect(push.cards).toHaveLength(2);
    for (const card of push.cards) {
      expect(readIoCard(card)).toMatchObject({ words: 40, events: 3 });
      expect(readIoCard({ ...card as object, timer: 20 })).toBeNull();
    }
  });

  it('keeps a new local time grant when a v1 remote lock arrives late, until local closing', () => {
    const start = finishSession(freshSave(), 'word');
    const oldLock = toDoc(sleep(start));
    const next = fromDoc(oldLock, wake(sleep(start)));
    expect(next.today.asleep).toBe(false);
    expect(next.today.sessions).toBe(1);
    expect(next.playTime.wakes).toBe(1);
    expect(fromDoc(toDoc(start), sleep(next)).today.asleep).toBe(true);
    expect(fromDoc(oldLock, freshSave()).today.asleep).toBe(true);
  });

  it('stays quiet on an old Worker without v2 (HTTP 404)', async () => {
    const cloud = fakeCloud();
    const a = ipad(cloud);
    await a.login();
    a.play(round('word'));
    cloud.setMode('missing');
    expect((await a.client.sync('io')).state).toBe('missing');
    expect(a.save.today.sessions).toBe(1);
  });
});
