import { expect, test, type Locator, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Save } from '../src/logic/save';
import { boot, debug, expectBigAndVisible, openParent, roundsLeft, seed, spoken } from './helpers';

const shots = process.env.IOKUN_V22_SHOTS;
const shotProject = 'landscape-1024x768';
const staged = (patch: Partial<Save['zpd']>, plazaPickup?: number, voice = false) => seed(s => ({
  ...s, plazaPickup, settings: { ...s.settings, voice, music: false, timeLimit: 0 },
  zpd: { ...s.zpd, ...patch },
}));
const at = (level: number) => ({ level, hist: [] });
const tap = async (page: Page, loc: Locator) => {
  await expect(loc).toBeEnabled();
  const box = await loc.boundingBox();
  if (!box) throw new Error('Expected a visible tap target');
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
};
const textFree = async (screen: Locator) => {
  expect(await screen.locator('svg text').count()).toBe(0);
  expect(await screen.textContent()).not.toMatch(/[\p{L}\p{N}]/u);
};
const recordOf = (page: Page, kind: keyof Save['zpd']) => page.evaluate(k => window.__iokun.save().today.rounds?.[k] ?? 0, kind);

test('plaza visits match, kitchen, wash and peek in order, with shelf copying and gentle help', async ({ page }, info) => {
  const errors = await boot(page, staged({ feed: at(6), match: at(6), wash: at(5), bake: at(5), peek: at(5) }));
  const gpu = await debug(page);
  expect(gpu.webgl2).toBe(true);
  if (process.platform === 'win32' && !process.env.CI) expect(gpu.gpu).toContain('Direct3D11');
  console.info(`${info.project.name} renderer: ${gpu.gpu}`);
  await tap(page, page.getByTestId('go-feed'));
  for (let round = 0; round < 4; round++) {
    await expect.poll(() => roundsLeft(page)).toBe(4 - round);
    await tap(page, page.locator('.number-choice[data-target=true]'));
  }
  const match = page.getByTestId('go-match');
  await expect(match).toHaveClass(/pickup/);
  await expectBigAndVisible(page, '.dock-btn');
  if (shots && info.project.name === shotProject) {
    mkdirSync(shots, { recursive: true });
    await page.screenshot({ path: join(shots, 'iokun-v22-plaza.png'), scale: 'css' });
  }
  await tap(page, match);
  const shelf = page.getByTestId('game-match');
  await expect(shelf).toHaveAttribute('data-level', '6');
  await textFree(shelf);
  await expectBigAndVisible(page, '.step-shelf .step-choice');
  if (shots && info.project.name === shotProject)
    await page.screenshot({ path: join(shots, 'iokun-v22-shelf.png'), scale: 'css' });
  for (let round = 0; round < 4; round++) {
    await expect.poll(() => recordOf(page, 'match')).toBe(round);
    if (round === 0) {
      const wrong = shelf.locator('.step-choice:not([data-target])');
      await tap(page, wrong.nth(0));
      await tap(page, wrong.nth(1));
      await expect(shelf.locator('.step-choice[data-faded]')).toHaveCount(3);
    }
    await tap(page, shelf.locator('.step-choice[data-target=true]'));
    await expect.poll(() => recordOf(page, 'match')).toBe(round + 1);
  }
  await tap(page, page.getByTestId('go-bake'));
  for (let i = 0; i < 3; i++) await tap(page, page.getByTestId('knead'));
  const kitchen = page.getByTestId('bake-pair');
  await expect(kitchen).toHaveAttribute('data-level', '5');
  await textFree(kitchen);
  for (let i = 0; i < 2; i++) {
    await tap(page, kitchen.locator('[data-target=true]'));
    await expect(kitchen.locator('.pair-oven')).toBeVisible();
    await tap(page, kitchen.getByTestId(`pair-friend-${i}`));
  }
  await expect.poll(() => recordOf(page, 'bake')).toBe(1);
  await tap(page, page.getByTestId('bake-done'));
  await tap(page, page.locator('.dock').getByTestId('go-wash'));
  const wash = page.getByTestId('game-wash');
  await expect(wash).toHaveAttribute('data-level', '5');
  await textFree(wash);
  await expectBigAndVisible(page, '.sort-crate');
  for (let round = 0; round < 4; round++) {
    for (let i = 0; i < 6; i++) await tap(page, wash.locator('.sort-crate[data-target=true]'));
    await expect.poll(() => recordOf(page, 'wash')).toBe(round + 1);
  }
  await tap(page, page.locator('.dock').getByTestId('go-peek'));
  const peek = page.getByTestId('game-peek');
  await expect(peek.locator('.peek')).toHaveAttribute('data-level', '5');
  await expect(peek.locator('.peek')).toHaveAttribute('data-shuffles', '2');
  await page.waitForTimeout(2300);
  await tap(page, peek.locator('[data-target=true]'));
  await expect.poll(() => recordOf(page, 'peek')).toBe(1);
  expect(errors).toEqual([]);
});

test('both five-slot patterns finish with a meal before a parent can select quantity matching', async ({ page }, info) => {
  const errors = await boot(page, staged({ feed: at(5) }));
  await tap(page, page.getByTestId('go-feed'));
  const tray = page.getByTestId('five-case');
  let fiveSlots: Buffer | undefined;
  for (let round = 0; round < 4; round++) {
    await expect.poll(() => roundsLeft(page)).toBe(4 - round);
    const box = tray.locator('.five-case');
    await expect(box.locator('.case-slot')).toHaveCount(5);
    await expectBigAndVisible(page, '.case-bun');
    const goal = Number(await box.getAttribute('data-goal'));
    const filled = Number(await box.getAttribute('data-filled'));
    expect(round % 2 === 0 ? filled === 3 || filled === 4 : filled === 0).toBe(true);
    if (round === 0 && shots && info.project.name === shotProject)
      fiveSlots = await page.screenshot({ scale: 'css' });
    for (let i = 0; i < goal - filled; i++) await tap(page, tray.getByTestId(`case-bun-${i}`));
    await expect(box).toHaveAttribute('data-filled', String(goal));
    await tap(page, tray.getByTestId('case-deliver'));
  }
  await expect(page.getByTestId('go-feed')).toBeVisible();
  expect(await page.evaluate(() => window.__iokun.save().zpd.feed.level)).toBe(5);
  await openParent(page);
  await page.getByTestId('parent-tab-play').click();
  await page.getByTestId('level-up-feed').click();
  await page.getByTestId('parent-close').click();
  await tap(page, page.getByTestId('go-feed'));
  const game = page.getByTestId('game-feed');
  await expect(game.locator('.number-plate')).toBeVisible();
  await textFree(game);
  await expectBigAndVisible(page, '.number-choice');
  if (fiveSlots && shots) {
    const numerals = await page.screenshot({ scale: 'css' });
    const viewport = page.viewportSize()!;
    const print = await page.context().newPage();
    await print.setViewportSize({ width: viewport.width * 2, height: viewport.height });
    await print.setContent(`<meta name="viewport" content="width=device-width"><body style="margin:0;display:flex">${[fiveSlots, numerals].map(
      png => `<img alt="" width="${viewport.width}" height="${viewport.height}" src="data:image/png;base64,${png.toString('base64')}">`
    ).join('')}</body>`);
    mkdirSync(shots, { recursive: true });
    await print.screenshot({ path: join(shots, 'iokun-v22-feed.png'), scale: 'css' });
    await print.close();
  }
  for (let round = 0; round < 3; round++) {
    await expect.poll(() => roundsLeft(page)).toBe(4 - round);
    await expect(game.locator('.number-plate circle')).toHaveCount(
      Number(await game.locator('[data-target=true]').getAttribute('data-count')));
    await tap(page, game.locator('[data-target=true]'));
  }
  expect(errors).toEqual([]);
});

test('size, ordering and length stay at the manually selected level', async ({ page }) => {
  await boot(page, staged({ match: at(5) }, 0));
  await tap(page, page.getByTestId('go-match'));
  const game = page.getByTestId('game-match');
  await expect(game).toHaveAttribute('data-level', '5');
  for (const [round, target] of [[0, 3], [1, 0], [2, 0], [2, 1], [2, 2], [3, 1]]) {
    await expect.poll(() => recordOf(page, 'match')).toBe(round);
    await expect(game.locator('.step-choice[data-target=true]')).toHaveAttribute('data-size', String(target));
    await tap(page, game.locator('.step-choice[data-target=true]'));
  }
  await expect.poll(() => recordOf(page, 'match')).toBe(4);
  expect(await page.evaluate(() => window.__iokun.save().zpd.match.level)).toBe(5);
});

test('the two-word errand plays both voices and the three train cars connect in order', async ({ page }) => {
  const errors = await boot(page, staged({ word: at(5), ride: at(5) }, undefined, true));
  await tap(page, page.getByTestId('go-word'));
  const word = page.getByTestId('game-word');
  await textFree(word);
  await expectBigAndVisible(page, '.step-pictures .step-choice');
  await expect.poll(async () => (await spoken(page)).filter(id => /^word\.w_.*\.name$/.test(id)).length).toBe(2);
  await expect.poll(() => page.evaluate(() => window.__iokun.voiceStarted())).toBeGreaterThanOrEqual(2);
  const errand = word.locator('.step-pictures [data-target=true]');
  await expect(errand).toBeEnabled({ timeout: 12_000 });
  await tap(page, errand);
  await tap(page, errand);
  await expect.poll(() => recordOf(page, 'word')).toBe(1);
  expect((await page.evaluate(() => window.__iokun.save().today.words)).length).toBe(2);
  await page.reload();
  await tap(page, page.getByTestId('go-train'));
  const cars = page.getByTestId('couple-cars');
  await expect(cars).toBeVisible();
  await textFree(cars);
  await expectBigAndVisible(page, '.coupling-step .step-choice');
  for (let i = 0; i < 3; i++) await tap(page, cars.locator('[data-target=true]'));
  await tap(page, page.getByTestId('ride-depart'));
  await tap(page, page.getByTestId('ride-deliver'));
  await expect.poll(() => recordOf(page, 'ride')).toBe(1);
  expect(errors).toEqual([]);
});

test('parent sees the new version and can switch presets and all seven levels', async ({ page }, info) => {
  await boot(page, staged({}));
  await openParent(page);
  await page.getByTestId('parent-tab-play').click();
  await expect(page.getByTestId('app-version')).toHaveText('v3.1.1');
  await page.getByTestId('level-big').click();
  const panel = page.getByTestId('parent-levels');
  for (const kind of ['word', 'feed', 'peek', 'match', 'wash', 'bake', 'ride']) {
    while ((await page.getByTestId(`level-${kind}`).textContent()) !== 'Lv.5') {
      await expect(page.getByTestId(`level-up-${kind}`)).toBeEnabled();
      await page.getByTestId(`level-up-${kind}`).click();
    }
  }
  await page.getByTestId('level-up-feed').click();
  await page.getByTestId('level-up-match').click();
  await expect(page.getByTestId('level-feed')).toHaveText('Lv.6');
  await expect(page.getByTestId('level-match')).toHaveText('Lv.6');
  await expect(page.getByTestId('level-up-feed')).toBeDisabled();
  if (shots && info.project.name === shotProject) {
    mkdirSync(shots, { recursive: true });
    await panel.screenshot({ path: join(shots, 'iokun-v22-parent.png'), scale: 'css' });
  }
  await page.getByTestId('level-big').click();
  await expect(page.getByTestId('level-feed')).toHaveText('Lv.4');
  await page.getByTestId('level-step').click();
  await expect(page.getByTestId('level-feed')).toHaveText('Lv.2');
});

test('the app applies an installed update on returning to the plaza', async ({ page }) => {
  test.skip(!!process.env.IOKUN_URL, 'Update checks use the local production preview');
  await boot(page, staged({ feed: at(6) }));
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await tap(page, page.getByTestId('go-feed'));
  await page.evaluate(async () => {
    const sw = new URL('sw.js', document.baseURI);
    sw.searchParams.set('update-test', Date.now().toString());
    await navigator.serviceWorker.register(sw, { updateViaCache: 'none' });
  });
  await page.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.includes('?update-test='));
  await expect(page.getByTestId('game-feed')).toBeVisible();
  for (let round = 0; round < 4; round++) {
    await expect.poll(() => roundsLeft(page)).toBe(4 - round);
    await tap(page, page.locator('.number-choice[data-target=true]'));
  }
  // The updated document has registered its canonical SW again. This requires a
  // full page load after the just-completed round, without losing that round.
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null &&
    !navigator.serviceWorker.controller.scriptURL.includes('?update-test='));
  await expect(page.locator('.dock').getByTestId('go-match')).toBeVisible();
  expect(await recordOf(page, 'feed')).toBe(4);
});
