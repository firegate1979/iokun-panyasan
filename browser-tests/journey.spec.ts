import { expect, test, type Page } from '@playwright/test';
import { join } from 'node:path';
import { boot, debug, seed, tapUntil } from './helpers';

const shotDir = process.env.IOKUN_V20A_SHOTS;
const v25Shots = process.env.IOKUN_V25_SHOTS;
const app = (page: Page) => page.locator('.app');
const save = (page: Page) => page.evaluate(() => window.__iokun.save());

async function childScreen(page: Page) {
  expect(await app(page).innerText()).not.toMatch(/[ぁ-ヿ一-龯A-Za-z0-9]/u);
  await expect(app(page).locator('svg text')).toHaveCount(0);
  await expect(app(page).locator('a[href]')).toHaveCount(0);
  expect(await app(page).evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}

test('the small home button ignores a tap and returns after holding', async ({ page }, info) => {
  await page.clock.install();
  await boot(page, seed(s => ({ ...s, settings: { ...s.settings, timeLimit: 0, voice: false, music: false } })));
  await page.getByTestId('go-bake').tap();
  const home = page.getByTestId('journey-back');
  await expect(home).toBeVisible();
  await childScreen(page);
  await expect(home).toHaveCSS('width', '72px');
  await expect(home).toHaveCSS('opacity', '0.76');
  await home.tap();
  await expect(app(page)).toHaveAttribute('data-screen', 'bake');

  await page.clock.pauseAt(new Date(Date.now() + 1000));
  const box = (await home.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.clock.runFor(490);
  await expect(app(page)).toHaveAttribute('data-screen', 'bake');
  expect(Number(await home.evaluate(el => el.style.getPropertyValue('--p')))).toBeGreaterThan(0.6);
  if (v25Shots && info.project.name === 'portrait-390x844') {
    await page.screenshot({ path: join(v25Shots, 'iokun-v25-subtle-home-hold.png') });
  }
  await page.clock.runFor(240);
  await expect(app(page)).toHaveAttribute('data-screen', 'plaza');
  await page.mouse.up();
});

test('bakery → steam train → forest matching → harbor washing → visible capsule', async ({ page }, info) => {
  const errors = await boot(page, seed(s => ({ ...s, settings: { ...s.settings, timeLimit: 0, voice: false, music: false } })), false);
  const shot = async (name: string, layout: string) => {
    if (shotDir && info.project.name === layout) await page.screenshot({ path: join(shotDir, `iokun-v20a-${name}.png`), animations: 'disabled' });
  };

  const measure = async (zone: string) => {
    const data = await debug(page);
    console.log(info.project.name, zone, data.gpu, { calls: data.calls, fps: data.fps, triangles: data.triangles });
    expect(data.calls, zone).toBeGreaterThan(0);
    expect(data.calls, zone).toBeLessThanOrEqual(150);
    expect(data.triangles, zone).toBeLessThanOrEqual(180_000);
  };
  const gpu = await debug(page);
  expect(gpu.webgl2).toBe(true);
  if (process.platform === 'win32' && !process.env.CI) expect(gpu.gpu).toMatch(/AMD Radeon 780M.*D3D11/i);
  await page.waitForTimeout(3000);
  await measure('plaza');
  await page.getByTestId('feature-fountain').click();
  await page.getByTestId('go-bake').click();
  for (let i = 0; i < 3; i++) await page.getByTestId('knead').click();
  await page.getByTestId('shape-triangle').click();
  await page.getByTestId('dough-pink').click();
  await page.getByTestId('top-strawberry').click();
  await childScreen(page);
  await shot('kitchen', 'portrait-390x844');
  await page.getByTestId('bake-oven').click();
  await page.getByTestId('bake-done').click();
  expect((await save(page)).basket).toEqual([{ shape: 'triangle', topping: 'strawberry', color: 'pink' }]);
  await page.reload();
  await expect(page.getByTestId('bread-basket')).toBeVisible();

  await page.getByTestId('go-train').click();
  await page.getByTestId('ride-load').click();
  await page.getByTestId('ride-depart').click();
  await page.getByTestId('ride-crossing').click();
  await page.getByTestId('ride-horn').click();
  await childScreen(page);
  await shot('train-forest', 'landscape-1024x768');
  await page.getByTestId('ride-deliver').waitFor({ state: 'visible', timeout: 27000 });
  await page.getByTestId('ride-deliver').click();
  await expect(app(page)).toHaveAttribute('data-zone', 'forest');
  await page.waitForTimeout(1250);
  await measure('forest');
  await expect(page.getByTestId('delivery-capsule')).toBeVisible();

  await page.getByTestId('go-match').click();
  await childScreen(page);
  await shot('pittanko', 'landscape-844x390');
  for (let round = 0; round < 2; round++) {
    const sample = page.getByTestId('match-sample');
    await expect(sample).toBeVisible();
    const i = Number(await sample.getAttribute('data-target'));
    if (round === 0) {
      const other = page.locator(`[data-option="${(i + 1) % 2}"]`);
      await other.click();
      await other.click();
      await expect(other).toBeDisabled();
    }
    await page.locator(`[data-option="${i}"]`).click();
    await expect(sample).toHaveCount(0);
  }
  await expect(app(page)).toHaveAttribute('data-screen', 'plaza');

  await page.getByTestId('go-truck').click();
  await page.getByTestId('ride-depart').click();
  await page.getByTestId('ride-horn').click();
  await page.getByTestId('ride-deliver').waitFor({ state: 'visible', timeout: 27000 });
  await page.getByTestId('ride-deliver').click();
  await expect(app(page)).toHaveAttribute('data-zone', 'harbor');
  await page.waitForTimeout(1250);
  await measure('harbor');

  await page.getByTestId('go-wash').click();
  await childScreen(page);
  const wash = page.getByTestId('game-wash');
  const target = page.getByTestId('wash-target');
  for (let round = 0; round < 2; round++) {
    if (round === 1) await page.getByTestId('wash-hands').click();
    await expect(wash).toHaveAttribute('data-phase', 'scrub');
    await target.tap();
    if (round === 0 && v25Shots && info.project.name === 'portrait-390x844') {
      await expect(wash.locator('.foam i').nth(7)).toBeVisible();
      await page.screenshot({ path: join(v25Shots, 'iokun-v25-wash-one-action.png') });
    }
    await expect(wash).toHaveAttribute('data-phase', 'rinse');
    if (round === 0) await shot('harbor-wash', 'portrait-390x844');
    await target.tap();
    if (round === 1) {
      await expect(wash).toHaveAttribute('data-phase', 'dry');
      await target.tap();
    }
    await expect(wash).toHaveAttribute('data-phase', 'done');
    if (round === 0) await expect(wash).toHaveAttribute('data-phase', 'scrub');
    else await expect(wash).toHaveCount(0);
  }
  await expect(app(page)).toHaveAttribute('data-screen', 'plaza');
  await page.getByTestId('delivery-capsule').click();
  await childScreen(page);
  await tapUntil(page, '[data-testid=gacha-handle]', () => page.getByTestId('gacha-capsule').isVisible());
  await page.reload();
  expect((await save(page)).opened).toBe(0);
  await tapUntil(page, '[data-testid=gacha-handle]', () => page.getByTestId('gacha-capsule').isVisible());
  await tapUntil(page, '[data-testid=gacha-capsule]', async () => (await save(page)).opened === 1);
  await page.reload();
  expect((await save(page)).opened).toBe(1);
  expect((await save(page)).today).toMatchObject({ trips: { forest: 1 }, visits: { forest: 1, harbor: 1 }, rounds: { bake: 1, ride: 2, match: 2, wash: 2 } });
  expect(errors).toEqual([]);
});
