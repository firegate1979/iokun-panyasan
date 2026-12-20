import { describe, expect, it } from 'vitest';
import { destination, journey, matchRound, plainBread, startWash, washStep, type Journey } from './journey';
import { addBread, freshSave, openCapsule, prizeProgress, sanitizeSave, visitZone } from './save';
import { PRIZES, prizeAt } from './gacha';

describe('bakery journey', () => {
  it('kneads, shapes, tops, bakes, loads and delivers the same bread', () => {
    let s: Journey = journey({ stage: 'yard' }, { type: 'kitchen' });
    expect(journey(s, { type: 'oven' })).toBe(s);
    for (let n = 0; n < 3; n++) s = journey(s, { type: 'knead' });
    s = journey(s, { type: 'shape', shape: 'triangle' });
    s = journey(s, { type: 'color', color: 'pink' });
    s = journey(s, { type: 'topping', topping: 'strawberry' });
    s = journey(journey(s, { type: 'oven' }), { type: 'baked' });
    expect(s).toEqual({ stage: 'baked', bread: { shape: 'triangle', topping: 'strawberry', color: 'pink' } });
    if (s.stage !== 'baked') throw Error('oven did not bake');
    const baked = addBread(freshSave(), s.bread);
    s = journey({ stage: 'yard' }, { type: 'board', from: 'plaza', vehicle: 'train', cargo: baked.basket[0] });
    expect(s).toMatchObject({ stage: 'load', to: 'forest' });
    expect(journey(s, { type: 'depart' })).toBe(s);
    s = journey(journey(journey(s, { type: 'loaded' }), { type: 'depart' }), { type: 'arrived' });
    expect(s).toMatchObject({ stage: 'arrived', cargo: baked.basket[0] });
    expect(journey(s, { type: 'arrived' })).toBe(s);
    const delivered = visitZone(baked, 'forest', true);
    expect(delivered).toMatchObject({ zone: 'forest', pendingCapsule: true, basket: [], today: { trips: { forest: 1 } } });
    expect(openCapsule(delivered)).not.toHaveProperty('pendingCapsule');
  });

  it('offers both routes from the start and allows empty return trips', () => {
    expect(destination('forest', 'train')).toBe('plaza');
    expect(destination('forest', 'truck')).toBe('harbor');
    expect(destination('harbor', 'truck')).toBe('plaza');
    const riding = journey({ stage: 'yard' }, { type: 'board', from: 'harbor', vehicle: 'train' });
    expect(riding).toMatchObject({ stage: 'ready', to: 'forest' });
    expect(visitZone(freshSave(), 'forest', false)).not.toHaveProperty('pendingCapsule');
    expect(addBread(freshSave(), plainBread).basket).toEqual([plainBread]);
  });

  it('unlocks exactly one new prize after old parade completions', () => {
    const old = sanitizeSave({ ...freshSave(), v: 1, opened: 77 }, '2026-12-20');
    expect(old.legacyBase).toBe(77);
    expect(prizeProgress(old)).toBe(11);
    expect(prizeAt(prizeProgress(old))).toEqual(PRIZES[11]);
    const next = openCapsule(old);
    expect(next.v2Opened).toBe(1);
    const complete = Array.from({ length: 80 }).reduce<typeof old>(s => openCapsule(s), old);
    expect(prizeProgress(complete)).toBe(36);
    expect(prizeAt(prizeProgress(complete))).toEqual({ type: 'parade' });
  });
});

describe('single-axis matching and accessible washing', () => {
  it('never asks for a choice outside its declared axis', () => {
    expect(matchRound(1, 0)).toMatchObject({ axis: 'color', count: 2 });
    expect(matchRound(2, 0)).toMatchObject({ axis: 'shape', count: 3 });
    expect(matchRound(3, 0)).toMatchObject({ axis: 'color', count: 4 });
    expect(matchRound(4, 0)).toMatchObject({ axis: 'size', count: 3 });
    for (let i = 0; i < 40; i++) expect(matchRound(4, i).target).toBeLessThan(matchRound(4, i).count);
  });
  it('supports repeated taps and completes rinsing, drying and tidying in order', () => {
    for (const mode of ['truck', 'hands'] as const) {
      let s = startWash(mode);
      for (let i = 0; i < 4; i++) s = washStep(mode, s, 2);
      expect(s.phase).toBe('rinse');
      for (let i = 0; i < 8; i++) s = washStep(mode, s, 1);
      expect(s.phase).toBe(mode === 'hands' ? 'dry' : 'done');
      expect(washStep(mode, s, 4).phase).toBe('done');
    }
    let s = startWash('toys');
    for (let i = 0; i < 3; i++) s = washStep('toys', s, 1);
    expect(s.phase).toBe('done');
  });
});
