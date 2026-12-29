import { describe, expect, it } from 'vitest';
import { bakeOrder, destination, journey, matchRound, orderMatched, packRound, plainBread, samePiece, SORT_BOXES, sortRound, startWash, washStep, type Journey } from './journey';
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
    expect(prizeProgress(complete)).toBe(63);
    expect(prizeAt(prizeProgress(complete))).toEqual({ type: 'parade' });
  });
});

describe('matching levels and accessible washing', () => {
  it('never asks for a choice outside its declared axis; L3 four colours / four shapes / three sizes', () => {
    expect(matchRound(1, 0)).toMatchObject({ axis: 'color', count: 2 });
    expect(matchRound(1, 1)).toMatchObject({ axis: 'size', count: 2 });
    expect(matchRound(2, 0)).toMatchObject({ axis: 'shape', count: 3 });
    expect(matchRound(3, 0)).toMatchObject({ axis: 'color', count: 4 });
    expect(matchRound(3, 1)).toMatchObject({ axis: 'shape', count: 4 });
    expect(matchRound(3, 2)).toMatchObject({ axis: 'size', count: 3 });
    for (let l = 1; l <= 4; l++) for (let i = 0; i < 40; i++) expect(matchRound(l, i).target).toBeLessThan(matchRound(l, i).count);
  });
  it('L4 colour × shape: only the piece with both the same colour and the same shape fits', () => {
    for (const round of [0, 2, 4, 6, 8, 10, 12, 14]) {
      const r = matchRound(4, round);
      expect(r.axis).toBe('combo');
      const opts = r.options!;
      expect(opts).toHaveLength(4);
      const t = opts[r.target];
      expect(opts.filter(o => o.shape === t.shape && o.color === t.color)).toHaveLength(1);
      expect(opts.filter(o => o.shape === t.shape && o.color !== t.color)).toHaveLength(1);
      expect(opts.filter(o => o.shape !== t.shape && o.color === t.color)).toHaveLength(1);
    }
    expect(new Set([0, 2, 4, 6].map(r => matchRound(4, r).target)).size).toBeGreaterThan(1);
  });
  it('おかたづけ: L1–L2 three things in two boxes, L3 four or five in two, L4 five in three; every box is used', () => {
    expect(sortRound(1, 0).items).toHaveLength(3);
    expect(sortRound(3, 0).items).toHaveLength(4);
    expect(sortRound(3, 1).items).toHaveLength(5);
    for (let i = 0; i < 20; i++) {
      const r = sortRound(4, i);
      expect(r.boxes).toBe(3);
      expect(r.items).toHaveLength(5);
      expect(new Set(r.items.map(it => it.box))).toEqual(new Set([0, 1, 2]));
      expect(new Set(r.items.map(it => it.id)).size).toBe(5);
      for (const it of r.items) expect(SORT_BOXES[it.box].items).toContain(it.id as never);
      expect(sortRound(3, i).items.every(it => it.box < 2)).toBe(true);
    }
  });
  it('L4 category matching offers a different item from the sample’s category', () => {
    for (const round of [3, 7, 11, 15, 19, 23]) {
      const r = matchRound(4, round);
      expect(r.axis).toBe('category');
      const { sample, items } = r.group!;
      expect(items).not.toContain(sample);
      const category = SORT_BOXES.find(({ items }) => (items as readonly string[]).includes(sample))!;
      expect(items.filter(id => (category.items as readonly string[]).includes(id))).toEqual([items[r.target]]);
    }
  });

  it('advances one phase per wash action and counts every toy when tidying', () => {
    for (const mode of ['truck', 'hands'] as const) {
      let s = startWash(mode);
      s = washStep(mode, s);
      expect(s.phase).toBe('rinse');
      s = washStep(mode, s);
      expect(s.phase).toBe(mode === 'hands' ? 'dry' : 'done');
      expect(washStep(mode, s).phase).toBe('done');
    }
    let s = startWash('toys');
    for (let i = 1; i < 3; i++) {
      s = washStep('toys', s);
      expect(s).toEqual({ phase: 'tidy', amount: i });
    }
    expect(washStep('toys', s).phase).toBe('done');
    s = startWash('toys');
    for (let i = 0; i < 4; i++) s = washStep('toys', s, 1, 5);
    expect(s.phase).toBe('tidy');
    expect(washStep('toys', s, 1, 5).phase).toBe('done');
  });
  it('パンづくり orders: L2 topping, L3 + shape, L4 + dough colour', () => {
    const o4 = bakeOrder(4, 0);
    expect(o4.color).toBeDefined();
    expect(bakeOrder(3, 0).color).toBeUndefined();
    expect(orderMatched(1, { shape: 'round' }, bakeOrder(1, 0))).toBe(true);
    expect(orderMatched(2, { shape: 'star', topping: bakeOrder(2, 1).topping }, bakeOrder(2, 1))).toBe(true);
    expect(orderMatched(3, { shape: 'star', topping: bakeOrder(3, 1).topping }, bakeOrder(3, 1))).toBe(false);
    expect(orderMatched(4, { ...o4 }, o4)).toBe(true);
    expect(orderMatched(4, { ...o4, color: o4.color === 'pink' ? 'green' : 'pink' }, o4)).toBe(false);
    expect(orderMatched(4, { shape: o4.shape, topping: o4.topping }, { ...o4, color: 'gold' })).toBe(true);
  });
  it('のりもの L3/L4: two or three marked boxes to pack and one that stays; packing is remembered for the trip', () => {
    for (let seed = 0; seed < 18; seed++) for (const level of [3, 4]) {
      const r = packRound(level, seed);
      expect(r.slots).toHaveLength(level === 4 ? 3 : 2);
      expect(r.boxes).toHaveLength(r.slots.length + 1);
      expect(r.boxes.filter(b => r.slots.some(s => samePiece(s, b)))).toHaveLength(r.slots.length);
      expect(new Set(r.boxes.map(b => `${b.shape}${b.color}`)).size).toBe(r.boxes.length);
    }
    let s: Journey = journey({ stage: 'yard' }, { type: 'board', from: 'plaza', vehicle: 'truck' });
    s = journey(s, { type: 'pack', misses: 1 });
    expect(s).toMatchObject({ stage: 'ready', packed: true, packMisses: 1 });
    expect(journey(s, { type: 'pack', misses: 0 })).toBe(s);
    s = journey(journey(s, { type: 'depart' }), { type: 'arrived' });
    expect(s).toMatchObject({ stage: 'arrived', packed: true, packMisses: 1 });
  });
});
