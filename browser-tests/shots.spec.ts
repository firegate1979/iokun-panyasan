// Screenshots: the four release images (when SHOT_DIR is set) and review shots
// of every child screen in every viewport.
import { expect, test } from '@playwright/test';
import { join } from 'node:path';
import { boot, debug, jpegWithExif, openParent, roundsLeft, screen, seed, tapActor, tapUntil } from './helpers';

const SHOT_DIR = process.env.SHOT_DIR;
const review = (name: string) => join('test-results', 'review', name);
const save = (name: string) => (SHOT_DIR ? join(SHOT_DIR, name) : review(name));
const crowded = () => seed((s) => ({ ...s, opened: 11, settings: { ...s.settings, crowd: 12, sessionsPerDay: 0 } }));

test('3D plaza with the whole first wave', async ({ page }, info) => {
  const errors = await boot(page, crowded());
  await expect.poll(async () => (await debug(page)).names.length, { timeout: 15000 }).toBeGreaterThanOrEqual(12);
  const d = await debug(page);
  for (const n of ['こむぎ', 'みみ', 'ぱお', 'ぴよ', 'けろ', 'ぺん', 'こん', 'ぷう', 'ちゅう', 'がお', 'くるりごう', 'ごとごと']) expect(d.names).toContain(n);
  expect(d.decos).toHaveLength(6);
  await page.waitForTimeout(2500);
  // a couple of friends jump for the photo
  const g = (await debug(page)).grounded;
  await tapActor(page, g[1]);
  await page.waitForTimeout(350);
  const shot = info.project.name.includes('1024') ? save('iokun-v1-3d-plaza.png') : review(`plaza-${info.project.name}.png`);
  await page.screenshot({ path: shot });
  expect(errors).toEqual([]);
});

test('pan douzo and kotoba screens', async ({ page }, info) => {
  const errors = await boot(page, seed((s) => ({ ...s, settings: { ...s.settings, sessionsPerDay: 0, level: 2 } })));
  await page.getByTestId('go-feed').click();
  await page.waitForFunction(() => window.__iokun.spoken().some((x) => x.includes('どうぞ！')));
  await page.waitForTimeout(3500);
  // feed one bun so the wish bubble shows progress
  await tapUntil(page, '.bun:not(.gone)', async () => (await page.locator('.wish i.on').count()) >= 1);
  await page.waitForTimeout(700);
  await page.screenshot({ path: info.project.name.startsWith('portrait') ? save('iokun-v1-pan-douzo.png') : review(`feed-${info.project.name}.png`) });
  await page.reload();
  await page.waitForFunction(() => (window.__iokun?.plaza()?.calls ?? 0) > 0);
  await page.getByTestId('go-word').click();
  await page.waitForFunction(() => window.__iokun.spoken().some((x) => x.endsWith('どれかな？')));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: review(`word-${info.project.name}.png`) });
  await page.reload();
  await page.waitForFunction(() => (window.__iokun?.plaza()?.calls ?? 0) > 0);
  await page.getByTestId('go-peek').click();
  await page.waitForTimeout(4500);
  await page.screenshot({ path: review(`peek-${info.project.name}.png`) });
  expect(errors).toEqual([]);
});

test('capsule and おやすみ ねんね', async ({ page }, info) => {
  const errors = await boot(page, seed((s) => ({ ...s, opened: 4, settings: { ...s.settings, level: 0 } })));
  await page.getByTestId('go-feed').click();
  for (let r = 4; r >= 1; r--) {
    await tapUntil(page, '.bun:not(.gone)', async () => (await roundsLeft(page)) < r || (await screen(page)) !== 'feed'
      || (await page.locator('.wish i.on').count()) >= 1);
    await expect.poll(async () => (await roundsLeft(page)) < r || (await screen(page)) !== 'feed', { timeout: 20000 }).toBe(true);
  }
  await tapUntil(page, '[data-testid=gacha-handle]', async () => page.getByTestId('gacha-capsule').isVisible());
  await page.waitForTimeout(1200);
  await page.screenshot({ path: review(`gacha-${info.project.name}.png`) });
  await tapUntil(page, '[data-testid=gacha-capsule]', async () => page.getByTestId('prize-pop').isVisible());
  await page.waitForTimeout(800);
  await page.screenshot({ path: review(`gacha-open-${info.project.name}.png`) });
  await expect.poll(() => screen(page), { timeout: 15000 }).toBe('plaza');
  await expect.poll(async () => (await debug(page)).names, { timeout: 15000 }).toContain('ちゅう');
  await expect.poll(async () => (await debug(page)).beds.length, { timeout: 25000 }).toBeGreaterThan(0);
  await page.waitForTimeout(2500);
  // tuck in two friends, the others are still waiting
  for (let k = 0; k < 2; k++) {
    const before = (await debug(page)).beds.length;
    await expect.poll(async () => { await tapActor(page, (await debug(page)).beds[0]); return (await debug(page)).beds.length; }, { timeout: 15000 }).toBeLessThan(before);
    await page.waitForTimeout(900);
  }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: info.project.name.includes('1024') ? save('iokun-v1-gacha-oyasumi.png') : review(`night-${info.project.name}.png`) });
  expect(errors).toEqual([]);
});

test('parent: photo slot, 3D photo stand and today record', async ({ page }, info) => {
  const errors = await boot(page, seed((s) => ({ ...s, opened: 3, settings: { ...s.settings, sessionsPerDay: 0 },
    today: { ...s.today, sessions: 2, plays: { word: 1, feed: 1, peek: 0 }, words: ['w_apple', 'w_dog', 'w_train', 'w_red'], counts: [1, 2, 2] } })));
  await openParent(page);
  await page.getByTestId('photo-input').setInputFiles({ name: 'toy.jpg', mimeType: 'image/jpeg', buffer: await jpegWithExif(page) });
  await expect(page.locator('.slot.filled')).toHaveCount(1, { timeout: 15000 });
  await expect.poll(async () => (await debug(page)).photos).toBe(1);
  await page.locator('.slot.filled').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: info.project.name.includes('1024') ? save('iokun-v1-parent-photo-slot.png') : review(`parent-${info.project.name}.png`) });
  await page.getByTestId('parent-close').click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: review(`photo-stand-${info.project.name}.png`) });
  expect(errors).toEqual([]);
});
