import { expect, test, type Page } from '@playwright/test';
import { join } from 'node:path';
import { boot, debug, expectBigAndVisible, hold, openParent, seed } from './helpers';
import { makeWordRound } from '../src/logic/word';

const shots = process.env.IOKUN_V31_SHOTS;
const quiet = seed(s => ({ ...s, settings: { ...s.settings, voice: false, music: false, timeLimit: 0 } }));
const ready = seed(s => ({ ...quiet, today: s.today, opened: 71, legacyBase: 18, v2Opened: 52,
  todayShowcase: [{ shape: 'round', topping: 'strawberry' }, { shape: 'star', color: 'pink' }, { shape: 'moon' }],
  vocabulary: {
    w_bus: { touched: true },
    w_firetruck: { touched: true, supported: true },
    w_apple: { touched: true, retained: true },
  },
}));
const app = (page: Page) => page.locator('.app');

async function checkChild(page: Page) {
  expect(await app(page).innerText()).not.toMatch(/[\p{L}\p{N}×]/u);
  await expect(app(page).locator('svg text')).toHaveCount(0);
}

test('a completed shelf adds only one new bread today and survives reload', async ({ page }, info) => {
  const errors = await boot(page, ready);
  const showcase = page.getByTestId('bread-showcase');
  await showcase.getByRole('button').first().tap();
  await expect(showcase.locator('.bread-bounce')).toHaveCount(1);
  await expect.poll(async () => (await debug(page)).playground, { timeout: 20000 }).toBeTruthy();
  await page.getByTestId('open-bread-shelf').tap();
  const shelf = page.getByTestId('bread-shelf');
  await expect(shelf).toBeVisible();
  const discovery = shelf.getByRole('button', { name: 'きょうの とくせいぱん' });
  await discovery.tap();
  await expect(discovery).toHaveCount(0);
  await expect(shelf.getByRole('button', { name: 'うさぎの ぱん' })).toBeVisible();
  await checkChild(page);
  if (shots && info.project.name === 'landscape-1024x768') {
    await page.screenshot({ path: join(shots, 'iokun-v31-plaza-play-zukan.png'), scale: 'css' });
  }
  await hold(page, '[data-testid=journey-back]', 780);
  await expect(shelf).toHaveCount(0);
  await page.reload();
  await page.getByTestId('open-bread-shelf').tap();
  await expect(discovery).toHaveCount(0);
  await expect(shelf.getByRole('button', { name: 'うさぎの ぱん' })).toBeVisible();
  await hold(page, '[data-testid=journey-back]', 780);
  await page.getByTestId('go-airship').tap();
  await page.getByTestId('ride-depart').tap();
  await page.getByTestId('ride-deliver').tap();
  await expect(app(page)).toHaveAttribute('data-zone', 'camp');
  await expect.poll(async () => (await debug(page)).playground, { timeout: 20000 }).toBe('swing');
  expect(errors).toEqual([]);
});

test('scenery responds to touch during travel on each vehicle', async ({ page }, info) => {
  await boot(page, quiet, false);
  for (const vehicle of ['train', 'truck', 'airship']) {
    await page.getByTestId(`go-${vehicle}`).tap();
    await page.getByTestId('ride-depart').tap();
    const ride = page.getByTestId('ride');
    await expect(ride).toHaveAttribute('data-stage', 'travel');
    await expect(ride.locator('.scenery-find')).toHaveCount(3);
    await expectBigAndVisible(page, '.scenery-find', 64);
    await page.getByTestId('scenery-0').tap();
    await expect(page.getByTestId('scenery-0').locator('.scenery-react')).toHaveCount(1);
    if (vehicle === 'train' && shots && info.project.name === 'landscape-1024x768') {
      await page.screenshot({ path: join(shots, 'iokun-v31-ride-scenery-touch.png'), scale: 'css' });
    }
    await checkChild(page);
    await hold(page, '[data-testid=journey-back]', 770);
    await expect(app(page)).toHaveAttribute('data-screen', 'plaza');
  }
});

test('work vehicle cards have distinct illustrated silhouettes', async ({ page }, info) => {
  const desired = ['w_firetruck', 'w_bus', 'w_truck'];
  const rng = (start: number) => {
    let state = start;
    return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  };
  const randomSeed = Array.from({ length: 4000 }, (_, i) => i * 7919).find(n => {
    const words = makeWordRound(0, [], rng(n)).cards.map(w => w.id);
    return desired.every(id => words.includes(id));
  });
  expect(randomSeed).toBeDefined();
  await boot(page, { ...quiet, settings: { ...quiet.settings, level: 0 } });
  await page.getByTestId('open-bread-shelf').tap();
  await expect(page.getByTestId('bread-shelf')).toBeVisible();
  await hold(page, '[data-testid=journey-back]', 770);
  await expect.poll(() => page.evaluate(() => window.__iokun.music())).toBe('morning');
  await page.evaluate(start => {
    window.addEventListener('pointerdown', () => {
      let state = start!;
      const previous = Math.random;
      Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
      setTimeout(() => { Math.random = previous; }, 0);
    }, { capture: true, once: true });
  }, randomSeed);
  await page.getByTestId('go-word').tap();
  await expect(page.getByTestId('game-word')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__iokun.music())).toBe('day');
  for (const id of desired) await expect(page.locator(`[data-word="${id}"] svg`)).toBeVisible();
  await checkChild(page);
  if (shots && info.project.name === 'portrait-390x844') {
    await page.screenshot({ path: join(shots, 'iokun-v31-vehicles-cards.png'), scale: 'css' });
  }
});

test('parents navigate records, seven play levels and settings in three tabs', async ({ page }, info) => {
  await boot(page, ready);
  await openParent(page);
  const tabs = page.getByRole('tab');
  await expect(tabs).toHaveCount(3);
  await expectBigAndVisible(page, '.p-tabs button', 48);
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('capsule-progress')).toHaveText('63 / 63');
  await expect(page.getByTestId('vocabulary-progress').locator('dd')).toHaveText(['3 語', '1 語', '1 語']);
  if (shots && info.project.name === 'landscape-1024x768') {
    await page.screenshot({ path: join(shots, 'iokun-v31-parent-3tabs.png'), scale: 'css' });
  }
  await tabs.nth(1).tap();
  await expect(page.getByTestId('parent-timer')).toBeVisible();
  await expect(page.getByTestId('parent-levels').locator('li')).toHaveCount(7);
  await tabs.nth(2).tap();
  await expect(page.getByTestId('photo-slots')).toBeVisible();
  await expect(page.getByTestId('cloud-panel')).toBeVisible();
  await tabs.nth(2).press('Home');
  await expect(tabs.first()).toBeFocused();
  await expect(page.getByTestId('vocabulary-progress')).toBeVisible();
});
