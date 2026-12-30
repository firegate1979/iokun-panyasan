import { expect, test } from '@playwright/test';
import { join } from 'node:path';
import { emptyDay, emptyStats, gameCounts, WORK_SETS_KEY } from '../src/logic/save';
import { boot, debug, openParent, screen, seed, spoken, tapUntil } from './helpers';

test('two feed sets visit all seven games and the delivery returns to the plaza', async ({ page }, info) => {
  const errors = await boot(page, seed(s => ({
    ...s,
    settings: { ...s.settings, voice: false, music: false, timeLimit: 0 },
    stats: { ...emptyStats(), rounds: 338, kinds: { word: 88, feed: 139, peek: 62, match: 14, wash: 8, bake: 16, ride: 11 } },
    zpdBoostV22: true,
    history: [{ ...emptyDay('2020-01-01'), rounds: { ...gameCounts(), feed: 5 } }],
    zpd: { ...s.zpd, bake: { level: 3, hist: [] }, ride: { level: 3, hist: [] }, wash: { level: 3, hist: [] } },
  })), false, true);
  if (process.platform === 'win32' && !process.env.CI) expect((await debug(page)).gpu).toMatch(/AMD.*D3D11/i);
  const app = page.locator('.app');
  const tokens = page.getByTestId('round-tokens');
  const save = () => page.evaluate(() => window.__iokun.save());
  const step = async (kind: string, left: number, voice: string) => {
    await expect(app).toHaveAttribute('data-screen', kind);
    await expect(tokens).toHaveAttribute('data-left', String(left));
    await expect(tokens.locator('span')).toHaveCount(4);
    await expect.poll(() => spoken(page)).toContain(voice);
    expect(await app.innerText()).not.toMatch(/[ぁ-ヿ一-龯A-Za-z0-9]/u);
  };
  const shot = (name: string) => {
    const dir = process.env.IOKUN_V23_SHOTS;
    return dir && info.project.name === 'landscape-1024x768'
      ? page.screenshot({ path: join(dir, `iokun-v23-${name}.png`), animations: 'disabled' }) : undefined;
  };
  const feed = () => tapUntil(page, '.bun:not(.gone)', async () => (await screen(page)) !== 'feed');

  await page.getByTestId('go-feed').click();
  await step('feed', 4, 'intro.feed');
  await feed();
  await step('wash', 3, 'wash.start');
  await expect(page.getByTestId('game-wash')).toHaveAttribute('data-mode', 'truck');
  await page.getByTestId('wash-target').tap();
  await expect(page.getByTestId('game-wash')).toHaveAttribute('data-phase', 'rinse');
  await page.getByTestId('wash-target').tap();
  await step('bake', 2, 'bake.knead');
  for (let i = 0; i < 3; i++) await page.getByTestId('knead').click();
  await expect(page.getByTestId('bake-request')).toHaveAttribute('data-level', '2');
  await page.getByTestId('top-strawberry').click();
  await shot('kitchen');
  await page.getByTestId('bake-oven').click();
  await expect(page.getByTestId('bake-done')).toBeVisible();
  expect((await save()).today.sessions).toBe(0);
  await page.getByTestId('bake-done').click();
  await step('ride', 1, 'ride.load');
  await page.getByTestId('ride-load').click();
  await page.getByTestId('ride-depart').click();
  const departed = Date.now();
  await page.getByTestId('ride-horn').click();
  await shot('delivery');
  await expect(page.getByTestId('ride-deliver')).toBeVisible({ timeout: 12_000 });
  expect(Date.now() - departed).toBeGreaterThanOrEqual(7_500);
  await page.getByTestId('ride-deliver').click();
  await expect(app).toHaveAttribute('data-zone', 'plaza');
  await expect(page.getByTestId('delivery-capsule')).toBeVisible();
  expect((await save()).today).toMatchObject({ sessions: 1, trips: { forest: 1 }, visits: { forest: 1 } });

  await page.getByTestId('go-feed').click();
  await step('feed', 4, 'intro.feed');
  await feed();
  await step('match', 3, 'match.start');
  const target = await page.getByTestId('match-sample').getAttribute('data-target');
  await page.locator(`[data-option="${target}"]`).click();
  await step('peek', 2, 'intro.peek');
  await tapUntil(page, '.hide-spot[data-target]', async () => (await screen(page)) === 'word');
  await step('word', 1, 'intro.word');
  await tapUntil(page, '.card[data-target]', async () => (await screen(page)) === 'plaza');
  const final = await save();
  expect(final.today).toMatchObject({
    sessions: 2,
    rounds: { word: 1, feed: 2, peek: 1, match: 1, wash: 1, bake: 1, ride: 1 },
    trips: { forest: 1 },
  });
  expect(final.stats?.rounds).toBe(346);
  for (const k of ['match', 'wash', 'bake', 'ride'] as const) expect(final.zpd[k].hist).toEqual([]);

  await openParent(page);
  await page.getByTestId('parent-tab-play').click();
  const balance = page.getByTestId('play-balance');
  await expect(balance.getByRole('listitem')).toHaveCount(7);
  await expect(balance.locator('[aria-label="直近7日 2問"]')).toHaveCount(1);
  if (process.env.IOKUN_V23_SHOTS && info.project.name === 'landscape-1024x768') {
    await balance.screenshot({ path: join(process.env.IOKUN_V23_SHOTS, 'iokun-v23-parent.png'), animations: 'disabled' });
  }
  const workSets = balance.getByRole('switch');
  await expect(workSets).toBeChecked();
  await workSets.uncheck();
  expect(await page.evaluate(k => localStorage.getItem(k), WORK_SETS_KEY)).toBe('off');
  await page.getByTestId('parent-close').click();
  await page.getByTestId('go-feed').click();
  await feedLegacyFirstRound();
  await expect(app).toHaveAttribute('data-screen', 'feed');
  await expect(tokens).toHaveAttribute('data-left', '3');
  expect(errors).toEqual([]);

  async function feedLegacyFirstRound() {
    await tapUntil(page, '.bun:not(.gone)', async () => (await tokens.getAttribute('data-left')) === '3');
  }
});
