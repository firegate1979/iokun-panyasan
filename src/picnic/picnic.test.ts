// @vitest-environment jsdom
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { voiceFile } from '../audio/voice';
import type { CloudSave } from '../cloud/client';
import { wordsIn } from '../logic/catalog';
import { dayKey, emptyStats, freshSave } from '../logic/save';
import { eligiblePicnic, finishPicnic, flushPicnic, observeRound, picnicForm, skipPicnic } from './local';
import { forms, motorMedian, result, sharesOne, type Probe, type Report } from './protocol';
import { picnicCues, picnicTasks } from './tasks';

const when = (d: number, time = '12:00:00') => +new Date(`2028-06-${String(d).padStart(2, '0')}T${time}+09:00`);
const day = dayKey(new Date(when(4)));
const seeded = () => {
  const save = freshSave(day);
  save.stats = { ...emptyStats(), rounds: 10 };
  return save;
};
const probe: Probe = {
  sessionId: 'a'.repeat(32), day, form: 'A', motorMs: 440,
  items: [result('A', 'wordPicture', false, 620)],
};
const data = () => JSON.parse(localStorage.getItem('io-picnic-v1')!);

beforeEach(() => localStorage.clear());

describe('picnic offer and isolated observations', () => {
  it('honors the JST offer window, rest lock, time budget, and prior ordinary rounds', () => {
    const save = seeded();
    expect(eligiblePicnic(save, when(4, '05:59:59'))).toBe(false);
    expect(eligiblePicnic(save, when(4, '06:00:00'))).toBe(true);
    expect(eligiblePicnic(save, when(4, '19:29:59'), 300_000)).toBe(true);
    expect(eligiblePicnic(save, when(4, '19:30:00'))).toBe(false);
    expect(eligiblePicnic(save, when(4), 299_999)).toBe(false);
    expect(eligiblePicnic({ ...save, today: { ...save.today, asleep: true } }, when(4))).toBe(false);
    expect(eligiblePicnic(freshSave(day), when(4))).toBe(false);
  });

  it('remembers skip for one day and rotates forms only after completion, scoped to the save epoch', () => {
    const save = seeded();
    skipPicnic(save.cloudEpoch, day);
    expect(eligiblePicnic(save, when(4))).toBe(false);
    expect(eligiblePicnic(save, when(5))).toBe(true);
    expect(picnicForm(save.cloudEpoch)).toBe('A');
    expect(finishPicnic(save.cloudEpoch, probe)).toBe(true);
    expect(finishPicnic(save.cloudEpoch, probe)).toBe(false);
    expect(eligiblePicnic(save, when(17))).toBe(false);
    expect(eligiblePicnic(save, when(18))).toBe(true);
    expect(picnicForm(save.cloudEpoch)).toBe('B');
    expect(picnicForm(save.cloudEpoch + 1)).toBe('A');
  });

  it('counts uncompressed levels separately and excludes free and automatic turns', () => {
    observeRound(0, 'feed', 4, false, { key: 'extraTaps', hit: true });
    observeRound(0, 'feed', 5, true);
    observeRound(0, 'feed', 6, true);
    observeRound(0, 'word', 4, false, { key: 'twoWordPartial', hit: true });
    observeRound(0, 'peek', 5, false, { key: 'preSwapTap', hit: true });
    observeRound(0, 'wash', 5, false, { key: 'crossDimSlide', hit: true });
    observeRound(0, 'match', 6, true);
    observeRound(0, 'bake', 5, true);
    observeRound(0, 'ride', 5, false);
    observeRound(0, 'peek', 0, true);
    observeRound(0, 'peek', 5, undefined, { key: 'preSwapTap', hit: true });
    expect(data().telemetry.cells).toEqual({
      'feed.4': { n: 1, ind: 0 }, 'feed.5': { n: 1, ind: 1 }, 'feed.6': { n: 1, ind: 1 },
      'word.4': { n: 1, ind: 0 }, 'peek.5': { n: 1, ind: 0 }, 'wash.5': { n: 1, ind: 0 },
      'match.6': { n: 1, ind: 1 }, 'bake.5': { n: 1, ind: 1 }, 'ride.5': { n: 1, ind: 0 },
    });
    expect(Object.values(data().telemetry.errors)).toEqual(Array(4).fill({ n: 1, opp: 1 }));
    expect(localStorage.length).toBe(1);
    expect(sharesOne(true, false)).toBe(true);
    expect(sharesOne(true, true)).toBe(false);
  });

  it('retries the exact session with an updated cumulative sequence and stops after acknowledgement', async () => {
    finishPicnic(0, probe);
    observeRound(0, 'feed', 6, true);
    let online = false;
    const reports: Report[] = [];
    const cloud = { sendPicnicReport: async (make: (device: string) => Report | undefined) => {
      const pending = make('device');
      if (pending) reports.push(pending);
      return pending && online ? 'accepted' : undefined;
    } } as unknown as CloudSave;
    await flushPicnic(cloud);
    expect(data().probes).toEqual([probe]);
    online = true;
    observeRound(0, 'feed', 6, false);
    await flushPicnic(cloud);
    await flushPicnic(cloud);
    expect(reports).toHaveLength(2);
    expect(reports[1]).toMatchObject({ slot: 'io', resetEpoch: 0, probe, telemetry: { cells: { 'feed.6': { n: 2, ind: 1 } } } });
    expect(reports[1].telemetry!.seq).toBeGreaterThan(reports[0].telemetry!.seq);
    expect(data().probes).toEqual([]);
    expect(data().last).toBe(day);
  });

  it('uses existing audio, contrasts four cards, and preserves parallel forms and motor bounds', () => {
    const save = seeded();
    const advanced = { ...save, zpd: { ...save.zpd,
      word: { level: 4, hist: [] }, feed: { level: 6, hist: [] }, match: { level: 6, hist: [] }, peek: { level: 4, hist: [] },
    } };
    const voiceIds: string[] = Object.values(picnicCues);
    voiceIds.push('feed.ask1', 'feed.ask2', 'feed.ask3');
    const targets: string[] = [];
    for (const form of forms) {
      for (const s of [save, advanced]) {
        const tasks = picnicTasks(s, form);
        expect(tasks.length).toBe(s === save ? 4 : 5);
        for (const t of tasks) {
          if ('voice' in t) voiceIds.push(t.voice);
          if ('options' in t) {
            expect(t.answer).toBeGreaterThanOrEqual(0);
            expect(t.options.length).toBeGreaterThan(t.answer);
          }
          if (t.kind === 'word') expect(new Set(t.options.map(w => w.id)).size).toBe(4);
          if (s === advanced && t.id === 'wordPhrase') targets.push(t.voice);
        }
      }
    }
    expect(new Set(targets).size).toBe(3);
    voiceIds.push(...(['creature', 'vehicle', 'work'] as const).flatMap(cat => wordsIn(cat).map(w => `word.${w.id}.ask1`)));
    for (const id of new Set(voiceIds)) {
      const file = voiceFile(id);
      expect(file, id).toBeTruthy();
      expect(existsSync(resolve('public', 'voices', file + '.mp3')), id).toBe(true);
    }
    expect(motorMedian([220, 650, 410, 300, 490])).toBe(410);
    expect(motorMedian([20, 30, 40, 50, 60])).toBeNull();
    expect(result('B', 'breadSign', false, 120_001)).not.toHaveProperty('firstMs');
  });
});
