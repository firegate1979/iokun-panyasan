// v2.0.1 「とくだい パン」: every bread target is giant, on screen, and answers the
// very first touch (even mid-flight, with a resting hand, or after a slip).
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Save } from '../src/logic/save';
import { boot, seed } from './helpers';

// IOKUN_BREAD_MEASURE=before only records sizes and pictures (used on v2.0.0).
const measureOnly = process.env.IOKUN_BREAD_MEASURE === 'before';
const tag = measureOnly ? 'before' : 'after';
const outDir = process.env.IOKUN_BREAD_OUT;

type Box = { id: string; x: number; y: number; w: number; h: number };
const quiet = (patch: (s: Save) => Save = s => s) => seed(s => patch({ ...s, settings: { ...s.settings, timeLimit: 0, voice: false, music: false } }));
const withLevel = (s: Save, kind: keyof Save['zpd'], level: number): Save => ({ ...s, zpd: { ...s.zpd, [kind]: { level, hist: [] } } });

async function boxes(page: Page, selector: string): Promise<Box[]> {
  return page.locator(selector).evaluateAll(els => els.map((e, i) => {
    const r = e.getBoundingClientRect();
    return { id: (e as HTMLElement).dataset.testid ?? `${e.className.toString().split(' ')[0]}-${i}`, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
  }));
}

let record: Record<string, Box[]> = {};
test.beforeEach(() => { record = {}; });
async function measure(page: Page, name: string, selector: string, min: number) {
  const vp = page.viewportSize()!;
  const found = await boxes(page, selector);
  record[name] = found;
  console.log(tag, name, found.map(b => `${b.id}:${b.w}x${b.h}@${b.x},${b.y}`).join(' '));
  if (measureOnly) return;
  expect(found.length, name).toBeGreaterThan(0);
  for (const b of found) {
    expect(Math.min(b.w, b.h), `${name} ${b.id} size`).toBeGreaterThanOrEqual(min);
    expect(b.x, `${name} ${b.id} left`).toBeGreaterThanOrEqual(0);
    expect(b.y, `${name} ${b.id} top`).toBeGreaterThanOrEqual(0);
    expect(b.x + b.w, `${name} ${b.id} right`).toBeLessThanOrEqual(vp.width + 0.5);
    expect(b.y + b.h, `${name} ${b.id} bottom`).toBeLessThanOrEqual(vp.height + 0.5);
  }
  // no two targets overlap (each one can be hit on its own)
  for (let i = 0; i < found.length; i++) for (let j = i + 1; j < found.length; j++) {
    const a = found[i];
    const c = found[j];
    const ox = Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x);
    const oy = Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y);
    expect(ox > 2 && oy > 2, `${name} ${a.id} overlaps ${c.id}`).toBe(false);
  }
}

async function shot(page: Page, name: string, project: string) {
  if (!outDir) return;
  mkdirSync(outDir, { recursive: true });
  await page.screenshot({ path: join(outDir, `${tag}-${name}-${project}.png`), animations: 'disabled' });
}

const phone = (page: Page) => Math.min(page.viewportSize()!.width, page.viewportSize()!.height) < 500;
/** The giant-bread floor for this screen: 3 across fill a phone's width; bigger everywhere else. */
const floor = (page: Page, phoneMin: number, tabletMin: number) => phone(page) ? phoneMin : tabletMin;

async function center(page: Page, selector: string) {
  const b = (await page.locator(selector).first().boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, b };
}

function save(project: string, name: string) {
  if (!outDir) return;
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, `${tag}-${name}-${project}.json`), JSON.stringify(record, null, 1));
}

test('giant bread: plaza dock and パンを どうぞ', async ({ page }, info) => {
  const errors = await boot(page, quiet(s => withLevel(s, 'feed', 3)));
  await measure(page, 'dock-feed', '[data-testid=go-feed]', floor(page, 100, 120));
  await measure(page, 'dock-bake', '[data-testid=go-bake]', floor(page, 80, 104));
  await page.getByTestId('go-feed').click();
  await expect(page.locator('.bun')).toHaveCount(4); // v2.1: a spare bun, three has to be meant
  await page.waitForTimeout(400);
  await measure(page, 'feed-buns', '.bun', floor(page, 128, 150));
  await shot(page, 'feed', info.project.name);
  save(info.project.name, 'feed');
  expect(errors).toEqual([]);
});

test('giant bread: わけっこ', async ({ page }, info) => {
  const errors = await boot(page, quiet(s => withLevel(s, 'feed', 4)));
  await page.getByTestId('go-feed').click();
  await expect(page.getByTestId('sharing')).toBeVisible();
  // v2.1: the first round is two each (the whole tray and both seats stay giant targets)
  await expect(page.getByTestId('sharing')).toHaveAttribute('data-per', '2');
  await page.waitForTimeout(400);
  await measure(page, 'share-seats-two-each', '.share-seat', floor(page, 120, 150));
  await measure(page, 'share-tray-two-each', '[data-testid=share-bread]', floor(page, 130, 160));
  for (const seat of [0, 1, 0, 1]) await page.getByTestId(`share-seat-${seat}`).click();
  // the one-each round: the two breads themselves are giant too
  await expect(page.getByTestId('sharing')).toHaveAttribute('data-per', '1', { timeout: 15000 });
  await page.waitForTimeout(400);
  await measure(page, 'share-seats', '.share-seat', floor(page, 120, 150));
  await measure(page, 'share-tray', '[data-testid=share-bread]', floor(page, 130, 160));
  await measure(page, 'share-bread', '.share-tray > span > *', floor(page, 110, 130));
  await shot(page, 'share', info.project.name);
  save(info.project.name, 'share');
  expect(errors).toEqual([]);
});

test('giant bread: kitchen and loading the vehicle', async ({ page }, info) => {
  const errors = await boot(page, quiet());
  await page.getByTestId('go-bake').click();
  await measure(page, 'knead', '[data-testid=knead]', floor(page, 150, 180));
  for (let i = 0; i < 3; i++) await page.getByTestId('knead').click();
  await expect(page.getByTestId('kitchen')).toHaveAttribute('data-stage', 'top');
  await page.waitForTimeout(400);
  await measure(page, 'kitchen-shapes', '[data-testid^=shape-]', floor(page, 104, 130));
  await measure(page, 'kitchen-toppings', '[data-testid^=top-]', floor(page, 84, 110));
  await measure(page, 'kitchen-colors', '.dough-color', floor(page, 56, 72));
  await measure(page, 'kitchen-oven', '[data-testid=bake-oven]', floor(page, 110, 130));
  await shot(page, 'kitchen', info.project.name);
  await page.getByTestId('bake-oven').click();
  await page.getByTestId('bake-done').waitFor();
  await page.waitForTimeout(400);
  await measure(page, 'kitchen-baked', '.oven-bread', floor(page, 140, 180));
  await page.getByTestId('bake-done').click();
  await page.getByTestId('go-train').click();
  await page.waitForTimeout(400);
  await measure(page, 'ride-load', '[data-testid=ride-load]', floor(page, 130, 160));
  await shot(page, 'ride', info.project.name);
  await page.getByTestId('ride-load').click();
  await page.getByTestId('ride-depart').click();
  await page.getByTestId('ride-deliver').waitFor({ timeout: 27000 });
  await page.waitForTimeout(400);
  await measure(page, 'ride-deliver', '[data-testid=ride-deliver]', floor(page, 130, 160));
  await page.getByTestId('ride-deliver').click();
  await expect(page.locator('.app')).toHaveAttribute('data-zone', 'forest');
  save(info.project.name, 'kitchen');
  expect(errors).toEqual([]);
});

test('giant bread: ぴったんこ', async ({ page }, info) => {
  const errors = await boot(page, quiet(s => withLevel({ ...s, zone: 'forest' }, 'match', 2)));
  await page.getByTestId('go-match').click();
  await expect(page.getByTestId('match-sample')).toBeVisible();
  await page.waitForTimeout(400);
  await measure(page, 'match-trays', '.match-tray', floor(page, 120, 150));
  await measure(page, 'match-sample', '[data-testid=match-sample]', floor(page, 120, 150));
  await shot(page, 'match', info.project.name);
  save(info.project.name, 'match');
  expect(errors).toEqual([]);
});

test.describe('every touch on bread answers', () => {
  test.skip(measureOnly, 'v2.0.1 behaviour');

  test('rapid taps while a bun is flying all land, in order, and counting never stalls', async ({ page }) => {
    await boot(page, quiet(s => withLevel(s, 'feed', 3)));
    await page.getByTestId('go-feed').click();
    await expect(page.locator('.bun')).toHaveCount(4); // v2.1: a spare bun, three has to be meant
    // no waiting for the opening words: the very first touch works
    for (let i = 0; i < 3; i++) {
      const c = await center(page, `.bun[data-bun="${i}"]`);
      await page.mouse.move(c.x, c.y);
      await page.mouse.down();
      await expect(page.locator(`.bun[data-bun="${i}"]`)).toHaveClass(/gone/, { timeout: 150 });
      await page.waitForTimeout(60);
      await page.mouse.up();
    }
    await expect(page.locator('.wish i.on')).toHaveCount(3, { timeout: 6000 });
    const order = await page.evaluate(() => window.__iokun.spoken().filter(s => /^feed\.count/.test(s)));
    expect(order.slice(0, 3)).toEqual(['feed.count1', 'feed.count2', 'feed.count3']);
  });

  test('a slap on the plate edge, a slipping finger and a resting hand still send the nearest bun', async ({ page }) => {
    await boot(page, quiet(s => withLevel(s, 'feed', 3)));
    await page.getByTestId('go-feed').click();
    await expect(page.locator('.bun')).toHaveCount(4); // v2.1: a spare bun, three has to be meant
    const vp = page.viewportSize()!;
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number; id: number }[]) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(p => ({ x: p.x, y: p.y, id: p.id, radiusX: 8, radiusY: 8 })) });

    // 1) a resting hand on the screen edge, then a new finger on the plate rim (not on a bun)
    const wrap = (await page.locator('.plate-wrap').boundingBox())!;
    const bun0 = await center(page, '.bun[data-bun="0"]');
    await touch('touchStart', [{ x: 4, y: vp.height / 2, id: 1 }]);
    const rim = { x: Math.max(wrap.x + 6, bun0.b.x - 14), y: bun0.b.y + bun0.b.height + 10, id: 2 };
    await touch('touchStart', [{ x: 4, y: vp.height / 2, id: 1 }, rim]);
    await expect(page.locator('.bun.gone')).toHaveCount(1, { timeout: 300 });
    await touch('touchEnd', [{ x: 4, y: vp.height / 2, id: 1 }]);
    await touch('touchEnd', []);

    // 2) a finger that lands on a bun and slides far away before lifting
    const next = await center(page, '.bun:not(.gone)');
    await touch('touchStart', [{ x: next.x, y: next.y, id: 3 }]);
    await touch('touchMove', [{ x: next.x + 90, y: next.y - 140, id: 3 }]);
    await touch('touchEnd', []);
    await expect(page.locator('.bun.gone')).toHaveCount(2, { timeout: 600 });

    // 3) a slow press held across the moment the previous bun is eaten
    const last = await center(page, '.bun:not(.gone)');
    await touch('touchStart', [{ x: last.x, y: last.y, id: 4 }]);
    await page.waitForTimeout(700);
    await touch('touchEnd', []);
    await expect(page.locator('.bun.gone')).toHaveCount(3);
    await expect(page.locator('.wish i.on')).toHaveCount(3, { timeout: 6000 });
  });

  test('sharing: tapping the bread itself serves the next friend, one action each', async ({ page }) => {
    await boot(page, quiet(s => withLevel(s, 'feed', 4)));
    await page.getByTestId('go-feed').click();
    await expect(page.getByTestId('sharing')).toBeVisible();
    await page.getByTestId('share-bread').click();
    await expect(page.getByTestId('share-seat-0')).toHaveAttribute('data-given', '1');
    await page.getByTestId('share-bread').click();
    await expect(page.getByTestId('share-seat-1')).toHaveAttribute('data-given', '1');
  });

  test('kitchen: the baked bread itself goes to the basket, decorations answer a poke', async ({ page }) => {
    await boot(page, quiet());
    await page.getByTestId('go-bake').click();
    for (let i = 0; i < 3; i++) await page.getByTestId('knead').click();
    // the proofing bread is not a dead picture
    await page.getByTestId('proofing-bread').click();
    await expect(page.getByTestId('proofing-bread')).toHaveClass(/hop/);
    await page.getByTestId('shape-square').click();
    await page.getByTestId('bake-oven').click();
    await page.getByTestId('baked-bread').click();
    await expect(page.locator('.app')).toHaveAttribute('data-screen', 'plaza');
    expect((await page.evaluate(() => window.__iokun.save())).basket).toHaveLength(1);
  });
});
