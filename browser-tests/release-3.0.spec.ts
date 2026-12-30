import { expect, test, type Page } from '@playwright/test';
import { join } from 'node:path';
import { boot, debug, hold, seed } from './helpers';
import { SAVE_KEY } from '../src/logic/save';
import { makeWordRound } from '../src/logic/word';

const shots = process.env.IOKUN_V30_SHOTS;
const bread = { shape: 'triangle', color: 'pink', topping: 'cheese' } as const;
const quiet = seed(s => ({ ...s, plazaPickup: 0, settings: { ...s.settings, voice: false, music: false, timeLimit: 0 } }));
const app = (page: Page) => page.locator('.app');
const saved = (page: Page) => page.evaluate(() => window.__iokun.save());
const home = (page: Page) => page.getByRole('button', { name: 'ひろばへ もどる' });

async function childText(page: Page) {
  expect(await app(page).innerText()).not.toMatch(/[\p{L}\p{N}×]/u);
  await expect(app(page).locator('svg text')).toHaveCount(0);
}

async function clearCorners(page: Page) {
  const overlaps = await page.locator('.app').evaluate(root => {
    const controls = [...root.querySelectorAll<HTMLElement>('button:not(:disabled), label.tap:not([aria-disabled=true]), .oven-frame')]
      .filter(el => el.getClientRects().length && getComputedStyle(el).visibility === 'visible');
    return controls.filter(el => el.matches('.play-home, .moon-btn, .moon-confirm')).flatMap(corner => {
      const a = corner.getBoundingClientRect();
      return controls.filter(el => el !== corner).flatMap(el => {
        const b = el.getBoundingClientRect();
        return Math.min(a.right, b.right) - Math.max(a.left, b.left) > .5 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > .5
          ? [`${corner.className}: ${el.dataset.testid ?? el.className}`] : [];
      });
    });
  });
  expect(overlaps).toEqual([]);
}

async function clearCornersIncludingTabletPortrait(page: Page) {
  await clearCorners(page);
  const viewport = page.viewportSize()!;
  if (viewport.width === 390) {
    await page.setViewportSize({ width: 768, height: 1024 });
    await clearCorners(page);
    await page.setViewportSize(viewport);
  }
}

test('each game and every vehicle stage has a hold-to-return control', async ({ page }, info) => {
  const requested = new Set(['w_white', 'w_short', 'w_wipe']);
  const samples = Array.from({ length: 1000 }, (_, i) => i / 1000);
  const pictures = (n: number) => makeWordRound(2, [], () => n).cards.filter(w => requested.has(w.id)).length;
  const sample = samples.reduce((best, n) => pictures(n) > pictures(best) ? n : best);
  await page.addInitScript(n => {
    Math.random = () => n;
    const schedule = window.setTimeout.bind(window);
    Object.defineProperty(window, 'setTimeout', { value: (handler: TimerHandler, delay?: number, ...args: unknown[]) =>
      schedule(handler, delay === 20_000 ? 2000 : delay, ...args) });
  }, sample);
  const errors = await boot(page, { ...quiet, basket: [bread], zpd: { ...quiet.zpd, word: { level: 2, hist: [] } } }, false);
  for (const kind of ['word', 'feed', 'match', 'bake']) {
    await page.getByTestId(`go-${kind}`).click();
    await expect(home(page)).toBeVisible();
    await clearCornersIncludingTabletPortrait(page);
    await home(page).click();
    await expect(app(page)).toHaveAttribute('data-screen', kind);
    if (shots && info.project.name === 'landscape-1024x768' && kind === 'word') {
      await childText(page);
      await expect(page.locator('[data-word=w_white], [data-word=w_short], [data-word=w_wipe]').first()).toBeVisible();
      await page.screenshot({ path: join(shots, 'iokun-v30-word-cards-homebtn.png'), scale: 'css' });
    }
    await hold(page, '.play-home', 850);
    await expect(app(page)).toHaveAttribute('data-screen', 'plaza');
  }
  await page.getByTestId('go-train').click();
  await expect(home(page)).toBeVisible();
  await page.getByTestId('ride-load').click();
  await expect(home(page)).toBeVisible();
  await page.getByTestId('ride-depart').click();
  await expect(page.getByTestId('ride')).toHaveAttribute('data-stage', 'travel');
  await expect(home(page)).toBeVisible();
  await clearCorners(page);
  await page.getByTestId('ride-deliver').waitFor({ timeout: 9000 });
  await expect(home(page)).toBeVisible();
  await hold(page, '.play-home', 850);
  await expect(app(page)).toHaveAttribute('data-screen', 'plaza');
  expect((await saved(page)).basket).toEqual([bread]);
  await page.addInitScript(key => {
    const next = sessionStorage.getItem('zone-fixture');
    if (next) localStorage.setItem(key, next);
  }, SAVE_KEY);
  for (const [zone, kind] of [['harbor', 'wash'], ['camp', 'peek'], ['camp', 'music']] as const) {
    await page.evaluate(next => sessionStorage.setItem('zone-fixture', JSON.stringify(next)), { ...quiet, zone });
    await page.reload();
    await page.getByTestId(`go-${kind}`).click();
    await expect(home(page)).toBeVisible();
    await clearCorners(page);
    await hold(page, '.play-home', 850);
    await expect(app(page)).toHaveAttribute('data-screen', 'plaza');
  }
  expect(errors).toEqual([]);
});

test('a bake stays in the window, ships with its toppings, and is eaten exactly once', async ({ page }, info) => {
  const errors = await boot(page, { ...quiet, opened: 25, legacyBase: 11, v2Opened: 14,
    basket: [{ shape: 'star', topping: 'honey' }] });
  await page.getByTestId('go-bake').click();
  for (let i = 0; i < 3; i++) await page.getByTestId('knead').click();
  await clearCornersIncludingTabletPortrait(page);
  await page.getByTestId('shape-triangle').click();
  await page.getByTestId('dough-pink').click();
  await page.getByTestId('top-cheese').click();
  await page.getByTestId('bake-oven').click();
  await page.getByTestId('bake-deliver').click();
  await page.getByTestId('ride-load').click();
  await page.getByTestId('ride-depart').click();
  await page.getByTestId('ride-deliver').dblclick();
  const meal = page.getByTestId('bread-munch');
  await expect(meal.locator('.bread-art.shape-triangle.dough-pink')).toContainText('🧀');
  if (shots && info.project.name === 'landscape-1024x768') {
    await childText(page);
    await page.screenshot({ path: join(shots, 'iokun-v30-delivery-munch.png'), scale: 'css', timeout: 1800 });
  }
  await expect(page.getByTestId('delivery-capsule')).toBeVisible();
  expect((await saved(page)).basket).toEqual([{ shape: 'star', topping: 'honey' }]);
  expect((await saved(page)).todayShowcase).toEqual([bread]);
  expect((await saved(page)).today.rounds?.ride).toBe(1);
  await page.getByTestId('go-train').click();
  await page.getByTestId('ride-depart').click();
  await page.getByTestId('ride-deliver').click();
  const showcase = page.getByTestId('bread-showcase');
  await expect(showcase.locator('.bread-art.shape-triangle.dough-pink')).toBeVisible();
  await clearCorners(page);
  await childText(page);
  if (shots && info.project.name === 'portrait-390x844') {
    await page.screenshot({ path: join(shots, 'iokun-v30-plaza-oven-showcase.png'), scale: 'css' });
    await page.setViewportSize({ width: 768, height: 1024 });
    await clearCorners(page);
    await childText(page);
  }
  expect(errors).toEqual([]);
});

test('manual and timer closing hold capsules for tomorrow with or without taps', async ({ page }, info) => {
  const minute = 60_000;
  const timed = info.project.name.startsWith('portrait');
  const errors = await boot(page, { ...quiet, pendingCapsule: true, lastGuest: 'deer',
    settings: { ...quiet.settings, timeLimit: timed ? 20 : 0 },
    playTime: { ...quiet.playTime, usedMs: timed ? 20 * minute - 2800 : 0 } });
  if (!timed) {
    await hold(page, '[data-testid=moon]', 1100);
    await clearCorners(page);
    await page.getByTestId('moon-confirm').click();
    for (let i = 0; i < 12; i++) await page.mouse.click(180, 180);
  }
  await expect(app(page)).toHaveAttribute('data-closing', 'asleep', { timeout: 19_000 });
  await expect(page.getByTestId('gacha')).toHaveCount(0);
  expect((await saved(page))).toMatchObject({ pendingCapsule: true, opened: 0, today: { asleep: true } });
  expect((await debug(page)).ids).toContain('deer');
  expect((await debug(page)).states.some(state => state === 'home')).toBe(false);
  await childText(page);
  if (shots && info.project.name === 'landscape-1024x768')
    await page.screenshot({ path: join(shots, 'iokun-v30-bedtime-calm.png'), scale: 'css' });
  await page.reload();
  await expect(app(page)).toHaveAttribute('data-closing', 'asleep');
  expect((await saved(page)).pendingCapsule).toBe(true);
  expect(errors).toEqual([]);
  expect((await saved(page)).capsuleDeferred).toBe(true);
  await page.clock.setFixedTime(new Date(Date.now() + 86_400_000));
  await page.reload();
  await expect(app(page)).toHaveAttribute('data-screen', 'plaza');
  await expect(page.getByTestId('delivery-capsule')).toBeVisible();
  await expect(page.getByTestId('gacha')).toHaveCount(0);
  expect((await saved(page)).opened).toBe(0);
});
