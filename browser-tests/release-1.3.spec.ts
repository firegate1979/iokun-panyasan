import { expect, test, type Page } from '@playwright/test';
import { join } from 'node:path';
import { boot, debug, deliverCapsule, returnFromForest, expectBigAndVisible, hold, openParent, roundsLeft, screen, seed, spoken, tapActor, tapUntil } from './helpers';

const app = (page: Page) => page.locator('.app');
const save = (page: Page) => page.evaluate(() => window.__iokun.save());
const shotDir = process.env.IOKUN_R1_SHOTS;
const muted = () => seed(s => ({ ...s, settings: { ...s.settings, voice: false, music: false } }));

async function answerRound(page: Page, left: number) {
  await tapUntil(page, '.card[data-target]', async () => (await screen(page)) !== 'word' || (await roundsLeft(page)) < left);
}

async function claimCapsule(page: Page) {
  await tapUntil(page, '[data-testid=gacha-handle]', () => page.getByTestId('gacha-capsule').isVisible());
  await tapUntil(page, '[data-testid=gacha-capsule]', async () => (await screen(page)) === 'plaza');
}

async function tuckAll(page: Page) {
  const count = (await debug(page)).beds.length;
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThanOrEqual(4);
  for (let i = count; i > 0; i--) {
    await expect.poll(async () => {
      const beds = (await debug(page)).beds;
      if (beds.length >= i) await tapActor(page, beds[0]);
      return (await debug(page)).beds.length;
    }, { timeout: 15000 }).toBeLessThan(i);
  }
}

async function checkChildScreen(page: Page) {
  expect(await app(page).innerText()).not.toMatch(/[ぁ-ヿ一-龯A-Za-z0-9]/u);
  await expect(app(page).locator('a[href]')).toHaveCount(0);
}

async function offsetClock(page: Page) {
  await page.addInitScript(() => {
    const now = performance.now.bind(performance);
    const clock = Object.assign(window, { playTimeOffset: 0 });
    Object.defineProperty(performance, 'now', { value: () => now() + clock.playTimeOffset });
  });
}
async function advance(page: Page, ms: number) {
  await page.evaluate(ms => { (window as Window & { playTimeOffset?: number }).playTimeOffset! += ms; }, ms);
}

test('three reward loops, reloads around a reward and repeatable daytime naps', async ({ page }, info) => {
  // Start at match so two sets rotate toward peek.
  const errors = await boot(page, { ...muted(), plazaPickup: 0 });
  const gpu = (await debug(page)).gpu;
  if (process.platform === 'win32' && !process.env.CI) {
    expect(gpu).toMatch(/AMD.*D3D11/i);
    expect(gpu).not.toMatch(/SwiftShader|llvmpipe|Software/i);
  }
  console.log(info.project.name, gpu);
  for (let i = 1; i <= 3; i++) {
    const [kind, target] = [
      ['word', '.card[data-target]'],
      ['feed', '.bun:not(.gone)'],
      ['peek', '.hide-spot[data-target]'],
    ][i - 1];
    await page.getByTestId(`go-${kind}`).click();
    for (let r = 4; r >= 1; r--) {
      await tapUntil(page, target, async () => (await screen(page)) !== kind || (await roundsLeft(page)) < r);
    }
    await deliverCapsule(page);
    await expect(page.getByTestId('gacha')).toBeVisible();
    if (i === 1) {
      await page.reload();
      await expect(page.getByTestId('gacha')).toBeVisible();
      expect((await save(page)).today.sessions).toBe(1);
      await tapUntil(page, '[data-testid=gacha-handle]', () => page.getByTestId('gacha-capsule').isVisible());
      await page.reload();
      await expect(page.getByTestId('gacha')).toBeVisible();
      expect((await save(page)).opened).toBe(0);
    }
    await claimCapsule(page);
    await returnFromForest(page);
    if (i === 2) await page.reload();
    await expect(page.getByTestId('go-word')).toBeEnabled();
    expect((await save(page)).opened).toBe(i);
    expect((await save(page)).today.sessions).toBe(i);
    expect((await save(page)).today.asleep).toBe(false);
  }
  for (let i = 0; i < 2; i++) {
    await expectBigAndVisible(page, '[data-testid=daybed]', 54);
    await page.getByTestId('daybed').click();
    await expect(app(page)).toHaveAttribute('data-nap', 'waiting');
    await expect.poll(async () => (await debug(page)).beds.length).toBe(1);
    if (i === 0) await page.waitForTimeout(1600);
    await page.getByTestId('daybed').click();
    await expect(app(page)).toHaveAttribute('data-nap', 'sleeping');
    await expect.poll(async () => (await debug(page)).sleeping).toBe(1);
    expect((await save(page)).today.asleep).toBe(false);
    expect((await debug(page)).phase).toBe('day');
    expect((await spoken(page)).some(id => id.startsWith('goodnight.'))).toBe(true);
    await expectBigAndVisible(page, '[data-testid=nap-sun]');
    expect(await app(page).evaluate(el => el.scrollTop)).toBe(0);
    await checkChildScreen(page);
    if (i === 0 && shotDir && info.project.name.includes('1024')) {
      await page.screenshot({ path: join(shotDir, 'iokun-v1.3-plaza-daybed.png') });
    }
    await page.getByTestId('nap-sun').click();
    await expect.poll(async () => (await debug(page)).sleeping).toBe(0);
    expect((await spoken(page)).at(-1)).toBe('morning.hi');
    await expect(page.getByTestId('go-word')).toBeEnabled();
  }
  expect(errors).toEqual([]);
});

test('JST timer, parent controls, sunset, shutter, tuck and wake', async ({ page }, info) => {
  await offsetClock(page);
  const errors = await boot(page, muted());
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const hiddenAt = (await save(page)).playTime.usedMs;
  await advance(page, 120_000);
  await page.waitForTimeout(400);
  expect((await save(page)).playTime.usedMs).toBe(hiddenAt);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await openParent(page);
  await page.getByTestId('parent-tab-play').click();
  for (const n of [20, 10, 30, 0, 20]) {
    await page.locator(`[data-choice="time:${n}"]`).click();
    await expect(page.locator(`[data-choice="time:${n}"]`)).toHaveAttribute('aria-checked', 'true');
    expect((await save(page)).settings.timeLimit).toBe(n);
    if (n === 0) await expect(page.getByTestId('extra-time')).toBeDisabled();
  }
  const used = (await save(page)).playTime.usedMs;
  await advance(page, 120_000);
  await page.waitForTimeout(400);
  expect((await save(page)).playTime.usedMs).toBe(used);
  if (shotDir && info.project.name.includes('1024')) {
    await page.screenshot({ path: join(shotDir, 'iokun-v1.3-parent-timer.png') });
  }
  await page.getByTestId('extra-time').click();
  expect((await save(page)).playTime.budgetMs).toBe(300_000);
  await expect(page.getByTestId('go-word')).toBeEnabled();
  await page.getByTestId('go-word').click();
  for (let r = 4; r > 1; r--) await answerRound(page, r);
  await advance(page, 23 * 60_000);
  await expect(app(page)).toHaveAttribute('data-closing', 'yokoku');
  await expect(app(page)).toHaveClass(/sky-evening/);
  await expect.poll(async () => (await spoken(page)).filter(id => id === 'night.sunset').length).toBe(1);
  await advance(page, 2 * 60_000);
  await expect(app(page)).toHaveAttribute('data-closing', 'last');
  await checkChildScreen(page);

  await expect(page.getByTestId('journey-back')).toBeVisible();
  await answerRound(page, 1);
  await expect(page.getByTestId('shutter')).toBeVisible();
  await expectBigAndVisible(page, '[data-testid=shutter]');
  await expect(page.locator('.dock')).toHaveCount(0);
  expect((await save(page)).opened).toBe(0);
  await page.getByTestId('shutter').click();
  expect(await app(page).evaluate(el => el.scrollTop)).toBe(0);
  expect((await save(page)).today.asleep).toBe(true);
  await expect(app(page)).toHaveAttribute('data-closing', 'tuck');
  await expect.poll(async () => (await debug(page)).shutterClosed).toBe(true);
  await tuckAll(page);
  await expect(page.getByTestId('next-up')).toBeVisible();
  await expect(page.getByTestId('next-up').locator('.emoji')).toHaveText(['🛁', '🍚', '🪥', '🛏️']);
  await checkChildScreen(page);
  await openParent(page);
  await page.getByTestId('parent-tab-play').click();
  await page.getByTestId('wake').click();
  await expect(page.getByTestId('go-word')).toBeEnabled();
  expect((await save(page)).today.sessions).toBe(1);
  expect((await save(page)).today.asleep).toBe(false);
  expect(errors).toEqual([]);
});

test('time expiry reaches the closing lock without starting another round', async ({ page }) => {
  await offsetClock(page);
  await boot(page, seed(s => ({ ...s, settings: { ...s.settings, voice: false, music: false, timeLimit: 10 } })));
  await page.getByTestId('go-word').click();
  await advance(page, 10 * 60_000);
  await expect(app(page)).toHaveAttribute('data-closing', 'last');
  await expect(app(page)).toHaveAttribute('data-screen', 'word');
  await advance(page, 4000);
  await page.getByTestId('journey-back').tap();
  await expect(app(page)).toHaveAttribute('data-screen', 'word');
  await advance(page, 91_000);
  await expect(page.getByTestId('shutter')).toBeVisible();
  expect((await save(page)).today.rounds?.word ?? 0).toBeLessThanOrEqual(1);
  expect((await save(page)).today.sessions).toBe(0);
  await page.reload();
  await expect(app(page)).toHaveAttribute('data-closing', 'asleep');
});

test('moon confirmation expires, parent can lock, and closing survives reload', async ({ page }) => {
  await offsetClock(page);
  await boot(page, muted());
  await page.getByTestId('moon').click();
  await expect(page.getByTestId('moon-confirm')).toHaveCount(0);
  await hold(page, '[data-testid=moon]', 1100);
  await expect(page.getByTestId('moon-confirm')).toBeVisible();
  await expect(page.getByTestId('moon-confirm')).toHaveCount(0, { timeout: 18000 });
  expect((await save(page)).today.asleep).toBe(false);
  await openParent(page);
  await page.getByTestId('parent-tab-play').click();
  await page.getByTestId('sleep-now').click();
  await expect(app(page)).toHaveAttribute('data-closing', 'close');
  expect((await save(page)).today.asleep).toBe(true);
  await page.reload();
  await expect(app(page)).toHaveAttribute('data-closing', 'asleep');
  await expect(page.getByTestId('go-word')).toHaveCount(0);
});


test('manual bedtime shows the routine pictures with recorded sound enabled', async ({ page }) => {
  const errors = await boot(page, seed(s => ({ ...s, settings: { ...s.settings, music: false } })));
  await hold(page, '[data-testid=moon]', 1100);
  await page.getByTestId('moon-confirm').click();
  await page.getByTestId('shutter').click();
  await expect(app(page)).toHaveAttribute('data-closing', 'tuck', { timeout: 17000 });
  await tuckAll(page);
  await expect(page.getByTestId('next-up').locator('.emoji')).toHaveText(['🛁', '🍚', '🪥', '🛏️']);
  await expect.poll(() => page.evaluate(() => window.__iokun.voiceStarted())).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
