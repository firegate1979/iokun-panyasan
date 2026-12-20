import { describe, expect, it } from 'vitest';
import { WORDS, CATEGORIES } from '../logic/catalog';
import { chibiIds } from '../characters';
import { PRIZES, LEGACY_PRIZE_COUNT } from '../logic/gacha';
import { freshSave, noteCount, noteRound, noteWord, visitZone, type Save } from '../logic/save';
import { fromDoc, ioCard, ioView, toDoc } from './ioCloud';
import { IO_DOC_V2_MAX_BYTES, IO_VIEW_MAX_BYTES, ioToday, isIoDoc2, isIoView, makeIoCard2, readCard } from './fixtures/ioWorker3f97dcac';

const day = '2026-12-20';
const bytes = (data: unknown) => new TextEncoder().encode(JSON.stringify(data)).length;

describe('deployed io Worker R2 (3f97dcac)', () => {
  it('accepts the v2 save, view and card from a completed collection and all four areas', () => {
    let s = WORDS.reduce((save, w) => noteWord(save, w.id), freshSave(day));
    s = visitZone(visitZone(visitZone(visitZone(s, 'plaza', false), 'forest', true), 'harbor', true), 'camp', true);
    s = noteCount(noteRound(noteRound(s, 'ride', true, 1), 'bake', undefined, 1), 2);
    s = { ...s, zpd: { ...s.zpd, word: { level: 4, hist: [] } }, opened: PRIZES.length,
      legacyBase: LEGACY_PRIZE_COUNT, v2Opened: PRIZES.length - LEGACY_PRIZE_COUNT };
    const doc = toDoc(s, 2);
    const view = ioView(doc, day);
    const card = ioCard(doc, day);
    expect(chibiIds).toHaveLength(30);
    expect(isIoDoc2(doc)).toBe(true);
    expect(isIoView(view)).toBe(true);
    expect(readCard('io', card)).toEqual(card);
    expect(doc.opened).toBe(63);
    expect(doc.zpd.word?.level).toBe(3);
    expect(fromDoc(doc, s, day).zpd.word.level).toBe(4);
    expect(Object.keys(doc.stats.words)).toHaveLength(120);
    expect(doc.days[day].trips).toEqual({forest:1,harbor:1,camp:1});
    expect(view.days[0]).toMatchObject({visits:{plaza:1,forest:1,harbor:1,camp:1}});
    expect(card).toMatchObject({ words:120, top:[118,119], trips:{forest:1,harbor:1,camp:1} });
    expect(Object.keys(card!.cats).sort()).toEqual([...CATEGORIES].sort());
    expect(ioToday(makeIoCard2(doc, day)).story).toContain('ほしぞらキャンプ');
    expect(isIoDoc2({...doc, v2Opened:64})).toBe(false);
    expect(isIoDoc2({...doc, zpd:{...doc.zpd, word:{level:4,hist:[]}}})).toBe(false);
    expect(isIoView({...view, words:{...view.words, invalid:1}})).toBe(false);
  });

  it('keeps maximal retained history below the deployed byte ceilings', () => {
    const active = WORDS.reduce((save, w) => noteWord(save, w.id), freshSave(day));
    const history: Save['history'] = Array.from({length: 14}, (_, i) => ({
      ...active.today, day: `2026-12-${String(i + 6).padStart(2, '0')}`, counts: Array(50).fill(4),
    }));
    const doc = toDoc({...active, history}, 2);
    const view = ioView(doc, day);
    expect(Object.keys(doc.days)).toHaveLength(15);
    expect(bytes(doc)).toBeLessThanOrEqual(IO_DOC_V2_MAX_BYTES);
    expect(bytes(view)).toBeLessThanOrEqual(IO_VIEW_MAX_BYTES);
    expect(isIoDoc2(doc)).toBe(true);
    expect(isIoView(view)).toBe(true);
  });
});
