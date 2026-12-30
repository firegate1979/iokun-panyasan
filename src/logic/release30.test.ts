import { expect, it } from 'vitest';
import { freshSave, nextPlazaPickup, openCapsule, PLAZA_PICKUPS, plazaPickupIndex,
  replenishBasket, rollDay, sanitizeSave, showcaseBread, sleep, visitZone } from './save';

it('maps every legacy plaza slot and rotates without moving the oven', () => {
  const plays = [0, 1, 2, 3, undefined].map(slot => PLAZA_PICKUPS[plazaPickupIndex(slot)]);
  expect(plays).toEqual(['match', 'peek', 'wash', 'peek', 'peek']);
  expect([0, 1, 2, 3].map(nextPlazaPickup)).toEqual([2, 0, 3, 0]);
});

it('keeps the baked display after delivery and saves both capsules through bedtime', () => {
  const day = '2026-12-30';
  const bread = { shape: 'triangle', topping: 'cheese', color: 'pink' } as const;
  const baked = showcaseBread(freshSave(day), bread);
  const shipped = visitZone(baked, 'forest', true);
  expect(shipped.basket).toEqual([]);
  const shippedAgain = visitZone(showcaseBread(shipped, bread), 'camp', true);
  const restored = sanitizeSave(JSON.parse(JSON.stringify(sleep(shippedAgain))), day);
  expect(restored.todayShowcase).toEqual([bread, bread]);
  expect(restored.opened).toBe(0);
  const morning = rollDay(restored, '2026-12-31');
  expect(morning.todayShowcase).toBeUndefined();
  expect(morning.pendingCapsule).toBe(true);
  expect(morning.capsuleDeferred).toBe(true);
  expect(openCapsule(morning).pendingCapsule).toBe(true);
  expect(openCapsule(openCapsule(morning))).toMatchObject({ opened: 2, today: { prizes: 2 } });
  expect(openCapsule(openCapsule(morning)).pendingCapsule).toBeUndefined();
});

it('a completed practice set only supplies a plain bun to an empty basket', () => {
  const fresh = freshSave();
  expect(replenishBasket(fresh).basket).toEqual([{ shape: 'round' }]);
  const full = (['round', 'triangle', 'square', 'flower'] as const).reduce((save, shape) =>
    showcaseBread(save, { shape, color: 'green', topping: 'melon' }), fresh);
  let save = full;
  for (let set = 0; set < 5; set++) save = replenishBasket(save);
  expect(save.basket).toEqual(full.basket);
});
