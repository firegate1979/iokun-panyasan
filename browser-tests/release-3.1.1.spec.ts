import { expect, test, type Locator, type Page } from '@playwright/test';
import { boot, seed } from './helpers';

const quiet = seed(s => ({ ...s, plazaPickup: 0, settings: { ...s.settings, voice: false, music: false, timeLimit: 0 } }));
const app = (page: Page) => page.locator('.app');

async function center(el: Locator, id: number) {
  const box = await el.boundingBox();
  if (!box) throw new Error('Touch target is hidden');
  return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test('instant dock answers a secondary touch before either finger lifts', async ({ page }) => {
  const errors = await boot(page, quiet);
  const cdp = await page.context().newCDPSession(page);
  const grip = { x: 32, y: 250, id: 1 };
  const word = await center(page.getByTestId('go-word'), 2);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [grip] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [grip, word] });
  await expect(app(page)).toHaveAttribute('data-screen', 'word');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  expect(errors).toEqual([]);
});

test('home holds for 700 ms while an edge finger stays down', async ({ page }) => {
  const errors = await boot(page, quiet);
  await page.getByTestId('go-word').tap();
  const cdp = await page.context().newCDPSession(page);
  const grip = { x: 10, y: 250, id: 1 };
  const home = page.getByTestId('journey-back');
  const button = await center(home, 2);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [grip] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [grip, button] });
  await expect.poll(() => home.evaluate(el => Number(el.style.getPropertyValue('--p')))).toBeGreaterThan(0);
  await expect(app(page)).toHaveAttribute('data-screen', 'plaza');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  expect(errors).toEqual([]);
});

test('a held interior finger does not block an ordinary navigation tap', async ({ page }) => {
  const errors = await boot(page, quiet);
  const cdp = await page.context().newCDPSession(page);
  const grip = { x: 32, y: 250, id: 1 };
  const shelf = await center(page.getByTestId('open-bread-shelf'), 2);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [grip] });
  await page.waitForTimeout(220);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [grip, shelf] });
  await expect(app(page)).toHaveAttribute('data-screen', 'plaza');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(app(page)).toHaveAttribute('data-screen', 'shelf');
  expect(errors).toEqual([]);
});

test('showcase trim hands taps through to the canvas while bread still responds', async ({ page }) => {
  const errors = await boot(page, { ...quiet, todayShowcase: [{ shape: 'round' }, { shape: 'star' }] });
  const showcase = page.getByTestId('bread-showcase');
  await expect(showcase).toBeVisible();
  await showcase.locator('.bread-touch').first().tap();
  await expect(showcase.locator('.bread-bounce')).toHaveCount(1);
  const point = await showcase.evaluate(el => {
    const box = el.getBoundingClientRect();
    return { x: Math.round(box.left + 3), y: Math.round(box.top + box.height / 2) };
  });
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.getAttribute('data-testid'), point)).toBe('plaza');
  await page.getByTestId('plaza').evaluate(el => el.addEventListener('pointerdown', () => el.setAttribute('data-hit', 'yes')));
  await page.touchscreen.tap(point.x, point.y);
  await expect(page.getByTestId('plaza')).toHaveAttribute('data-hit', 'yes');
  expect(errors).toEqual([]);
});

test('native switch activation keeps one knead per press and accepts keyboard activation', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'vibrate', { value: undefined });
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' });
  });
  const errors = await boot(page, quiet);
  await page.getByTestId('go-bake').tap();
  const kitchen = page.getByTestId('kitchen');
  const dough = page.getByRole('checkbox', { name: 'きじを こねる' });
  await expect(dough).toHaveAttribute('switch', '');
  await dough.tap();
  await dough.tap();
  await expect(kitchen).toHaveAttribute('data-stage', 'knead');
  await dough.press('Space');
  await expect(kitchen).toHaveAttribute('data-stage', 'top');
  expect(errors).toEqual([]);
});

test('meal taps bounce immediately, then skip exactly once after the minimum display', async ({ page }) => {
  const errors = await boot(page, quiet);
  await page.getByTestId('go-bake').tap();
  for (let i = 0; i < 3; i++) await page.getByTestId('knead').tap();
  await page.getByTestId('bake-oven').tap();
  await page.getByTestId('bake-serve').tap();
  const meal = page.getByTestId('bread-munch');
  await meal.tap();
  await expect(meal.locator('.result-poke')).toBeVisible();
  await page.waitForTimeout(480);
  await meal.tap();
  await expect(app(page)).toHaveAttribute('data-screen', 'plaza', { timeout: 1000 });
  expect(await page.evaluate(() => window.__iokun.save().today.rounds?.bake)).toBe(1);
  expect(errors).toEqual([]);
});
