import { expect, test } from '@playwright/test';
import { emptyStats, freshSave, prizeProgress, SAVE_KEY, sleep } from '../src/logic/save';
import { picnicTasks } from '../src/picnic/tasks';
import { boot, expectBigAndVisible, hold, screen } from './helpers';

const at = (time: string) => new Date(`2028-06-15T${time}+09:00`);
const goodSave = () => {
  const save = freshSave('2028-06-15');
  return {
    ...save, zpdBoostV21: true, zpdBoostV22: true, stats: { ...emptyStats(), rounds: 12 },
    zpd: { ...save.zpd, word: { level: 4, hist: [] }, feed: { level: 6, hist: [] },
      match: { level: 6, hist: [] }, peek: { level: 4, hist: [] } },
  };
};

test('offers before the cutoff, and skip leaves normal plaza play available all day', async ({ page }) => {
  await page.clock.setFixedTime(at('19:29:00'));
  await boot(page, goodSave(), false, true);
  await expect(page.getByTestId('picnic-invite')).toBeVisible();
  await page.getByTestId('picnic-skip').tap();
  await expect(page.getByTestId('picnic-invite')).toBeVisible();
  await hold(page, '[data-testid=picnic-skip]', 750);
  await expect(page.getByTestId('picnic-invite')).toHaveCount(0);
  await page.locator('.dock-btn.feed-btn').tap();
  await expect.poll(() => screen(page)).toBe('feed');
  await page.reload();
  await expect.poll(() => screen(page)).toBe('plaza');
  await expect(page.getByTestId('picnic-invite')).toHaveCount(0);
});

test('night, 19:30, and less than five minutes do not show a picnic invitation', async ({ page }) => {
  await page.clock.setFixedTime(at('19:30:00'));
  await boot(page, goodSave(), false);
  await expect(page.getByTestId('picnic-invite')).toHaveCount(0);
  await page.clock.setFixedTime(at('12:00:00'));
  await expect(page.getByTestId('picnic-invite')).toBeVisible();
  const locked = sleep(goodSave());
  const short = goodSave();
  short.playTime.usedMs = short.settings.timeLimit * 60_000 - 250_000;
  await page.addInitScript(key => {
    const override = sessionStorage.getItem('picnic-override');
    if (override) localStorage.setItem(key, override);
  }, SAVE_KEY);
  for (const next of [short, locked]) {
    await page.evaluate(save => sessionStorage.setItem('picnic-override', JSON.stringify(save)), next);
    await page.reload();
    await expect.poll(() => screen(page)).toBe(next.today.asleep ? 'night' : 'plaza');
    await expect(page.getByTestId('picnic-invite')).toHaveCount(0);
  }
});

test('one touch per picture, including a miss, completes a picnic and earns one capsule', async ({ page }) => {
  await page.clock.setFixedTime(at('12:00:00'));
  const old = goodSave();
  const errors = await boot(page, old, false, true);
  const save = () => page.evaluate(() => window.__iokun.save());
  const baseline = await save();
  const start = page.getByTestId('picnic-start');
  await expect(start).toBeVisible();
  await expectBigAndVisible(page, '[data-testid=picnic-start]', 168);
  // The tap has already changed screens at pointerdown, without waiting for release.
  const startBox = (await start.boundingBox())!;
  await page.mouse.move(startBox.x + startBox.width / 2, startBox.y + startBox.height / 2);
  await page.mouse.down();
  await expect.poll(() => screen(page)).toBe('picnic');
  await page.mouse.up();
  const picnic = page.getByTestId('picnic');
  for (let i = 0; i < 5; i++) {
    const bun = page.getByTestId('picnic-bun');
    await expect(bun).toBeVisible();
    await expectBigAndVisible(page, '[data-testid=picnic-bun]', 168);
    await page.waitForTimeout(225);
    await bun.tap();
  }
  const tasks = picnicTasks(old, 'A');
  for (const task of tasks) {
    await expect(picnic).toHaveAttribute('data-step', task.id);
    await expect(picnic).toHaveAttribute('data-phase', 'choose');
    await expectBigAndVisible(page, '[data-testid=picnic-choice]', 168);
    expect(await picnic.innerText()).not.toMatch(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}A-Za-z0-9%]/u);
    const choice = task.kind === 'peek' ? page.getByTestId('picnic-choice').first()
      : page.getByTestId('picnic-choice').nth((task.answer + 1) % task.options.length);
    await choice.tap();
    await expect(picnic).toHaveAttribute('data-phase', 'spark');
  }
  await expect(page.getByTestId('picnic-deliver')).toBeVisible();
  await page.getByTestId('picnic-deliver').tap();
  await expect(picnic.getByLabel('ごほうびの かぷせる')).toBeVisible();
  await expect.poll(() => screen(page)).toBe('plaza');
  await expect(page.getByTestId('picnic-invite')).toHaveCount(0);
  const after = await save();
  expect(prizeProgress(after)).toBe(prizeProgress(old) + 1);
  for (const k of ['zpd', 'today', 'stats', 'history', 'basket', 'pendingCapsule', 'recentWords'] as const) {
    expect(after[k]).toEqual(baseline[k]);
  }
  const queue = await page.evaluate(() => JSON.parse(localStorage.getItem('io-picnic-v1')!));
  expect(queue.probes).toHaveLength(1);
  expect(queue.probes[0].items.map((item: { id: string }) => item.id)).toEqual(tasks.map(t => 'A.' + t.id));
  expect(queue.probes[0].items[0].ind).toBe(0);
  expect(queue.probes[0].motorMs).toBeGreaterThanOrEqual(150);
  expect(errors.filter(x => x.includes('/voices/') && x.includes('HTTP 404'))).toEqual([]);
});
