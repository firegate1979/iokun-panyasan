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
const round = (kind: 'word' | 'feed' | 'peek' | 'match' | 'wash' | 'bake' | 'ride') => (s: Save) => finishSession(noteRound(recordOutcome(s, kind, true), kind, true, 1), kind);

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
      expect(s.today.rounds).toMatchObject({ word: 1, feed: 1, peek: 1 });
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
    expect(push.cards).toHaveLength(3);                       // today, yesterday, the day before (Worker: ≤ 3)
    expect((push.cards as { day: string }[]).map(c => c.day)).toEqual([date(2), date(1), date(0)]);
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

  it('falls back after E_SCHEMA and recovers all expansion progress when capabilities upgrade', async () => {
    const cloud = fakeCloud();
    cloud.supportIoSchema(2, true);
    const a = ipad(cloud), b = ipad(cloud);
    await a.login(); await b.login();
    a.play(s => {
      const next = round('ride')(round('bake')(round('wash')(round('match')(round('word')(s)))));
      return { ...noteWord(next, 'w_excavator'), opened: 14, v2Opened: 3, playTime: { ...s.playTime, usedMs: 180_000 },
        today: { ...next.today, words: ['w_excavator', 'w_dog'], trips: { forest: 1 }, visits: { forest: 1 } } };
    });
    expect((await a.client.sync('io')).state).toBe('synced');
    expect(isIoView(cloud.pushes.at(-1)?.view)).toBe(true);
    expect(a.save.today.rounds?.wash).toBe(1);
    expect(a.save.stats?.words.w_excavator).toBe(1);
    expect(a.save.v2Opened).toBe(3);
    await b.client.sync('io');
    expect(b.save.today.rounds?.ride).toBe(0);
    cloud.supportIoSchema(2);
    expect((await a.client.sync('io')).state).toBe('synced');
    expect((await b.client.sync('io')).state).toBe('synced');
    expect(b.save.today.rounds).toMatchObject({ word: 1, match: 1, wash: 1, bake: 1, ride: 1 });
    expect(b.save.v2Opened).toBe(3);
    expect(b.save.stats?.words.w_excavator).toBe(1);
    expect(b.save.today.visits?.forest).toBe(1);
    expect(b.save.today.usedSec).toBe(180);
    const shot = cloud.pushes.at(-1)!;
    expect(JSON.parse(shot.bytes).schemaV).toBe(2);
    expect(shot.cards.at(-1)).toMatchObject({ v: 2, minutes: 3, trips: { forest: 1 }, events: 5 });
    expect(shot.bytes).not.toMatch(/pendingCapsule|budgetMs|basket|nickname|https?:/i);
  });

  it('merges equal first-time v2 counters after both devices establish the same shadow', async () => {
    const cloud = fakeCloud();
    cloud.supportIoSchema(2);
    const a = ipad(cloud), b = ipad(cloud);
    await a.login(); await b.login();
    a.play(round('word'));
    await a.client.sync('io'); await b.client.sync('io');
    cloud.setMode('offline');
    a.play(s => noteWord(round('match')(s), 'w_excavator'));
    b.play(s => noteWord(round('match')(s), 'w_excavator'));
    cloud.setMode('v2');
    await a.client.sync('io'); await b.client.sync('io'); await a.client.sync('io');
    expect(a.save.stats?.words.w_excavator).toBe(2);
    expect(b.save.today.rounds?.match).toBe(2);
  });

  it('drops stale v2 bedtime locks while retaining played seconds and a new grant', () => {
    const initial = freshSave();
    const slept = sleep({ ...initial, playTime: { ...initial.playTime, usedMs: 90_000 } });
    const granted = wake(slept, true);
    const doc = toDoc(granted, 2);
    doc.days[dayKey()].lockGen = 0;
    const result = fromDoc(doc, initial);
    expect(result.today).toMatchObject({ asleep: false, usedSec: 90, grant: 1 });
    expect(result.playTime.wakes).toBe(1);
    expect(result.playTime.usedMs).toBe(0);
    expect(fromDoc(toDoc(sleep(granted), 2), result).today.asleep).toBe(true);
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

it('keeps the v3 bakery display and capsule queue device-local in both wire schemas', () => {
  const local = freshSave();
  const decorated = { ...local, todayShowcase: [{ shape: 'star' as const, color: 'pink' as const }],
    lastGuest: 'deer' as const, plazaPickup: 2, pendingCapsule: true, queuedCapsules: 1, capsuleDeferred: true as const };
  for (const version of [1, 2]) {
    const wire = toDoc(decorated, version);
    expect(wire).toEqual(toDoc(local, version));
    expect(fromDoc(wire, decorated)).toMatchObject({
      todayShowcase: decorated.todayShowcase, lastGuest: 'deer', plazaPickup: 2,
      pendingCapsule: true, queuedCapsules: 1, capsuleDeferred: true,
    });
  }
});


it('keeps discovery and vocabulary local with a full v2 capsule counter', () => {
  const local = { ...freshSave(), opened: 99999, legacyBase: 18, v2Opened: 52 };
  const decorated = { ...local,
    specialBreads: { day: local.today.day, count: 12 },
    bakedCollection: [{ shape: 'flower' as const }],
    vocabulary: { w_apple: { touched: true as const, firstDay: local.today.day, supported: true as const } },
  };
  for (const version of [1, 2]) {
    const wire = toDoc(decorated, version);
    expect(wire).toEqual(toDoc(local, version));
    expect(wire.opened).toBe(99999);
    expect(wire.v2Opened).toBe(version === 2 ? 52 : undefined);
    expect(fromDoc(wire, decorated)).toMatchObject({
      specialBreads: decorated.specialBreads, vocabulary: decorated.vocabulary, bakedCollection: decorated.bakedCollection,
    });
  }
});
