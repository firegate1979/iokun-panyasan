// Screenshots: the four release images (when SHOT_DIR is set) and review shots
// of every child screen in every viewport.
import { expect, test } from '@playwright/test';
import { join } from 'node:path';
import { boot, debug, deliverCapsule, hold, jpegWithExif, openParent, roundsLeft, screen, seed, spoken, tapActor, tapUntil } from './helpers';

const SHOT_DIR = process.env.SHOT_DIR;
const review = (name: string) => test.info().outputPath('review', name);
const save = (name: string) => (SHOT_DIR ? join(SHOT_DIR, name) : review(name));
const crowded = () => seed((s) => ({ ...s, opened: 11, settings: { ...s.settings, crowd: 12, timeLimit: 0 } }));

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
  const errors = await boot(page, seed((s) => ({ ...s, settings: { ...s.settings, timeLimit: 0, level: 2 } })));
  await page.getByTestId('go-feed').click();
  await page.waitForFunction(() => window.__iokun.spoken().some((x) => x.startsWith('feed.ask')));
  await page.waitForTimeout(3500);
  // feed one bun so the wish bubble shows progress
  await tapUntil(page, '.bun:not(.gone)', async () => (await page.locator('.wish i.on').count()) >= 1);
  await page.waitForTimeout(700);
  await page.screenshot({ path: info.project.name.startsWith('portrait') ? save('iokun-v1-pan-douzo.png') : review(`feed-${info.project.name}.png`) });
  await page.reload();
  await page.waitForFunction(() => (window.__iokun?.plaza()?.calls ?? 0) > 0);
  await page.getByTestId('go-word').click();
  await page.waitForFunction(() => window.__iokun.spoken().some((x) => /^word\.\w+\.ask\d$/.test(x)));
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
  await deliverCapsule(page);
  await tapUntil(page, '[data-testid=gacha-handle]', async () => page.getByTestId('gacha-capsule').isVisible());
  await page.waitForTimeout(1200);
  await page.screenshot({ path: review(`gacha-${info.project.name}.png`) });
  await tapUntil(page, '[data-testid=gacha-capsule]', async () => page.getByTestId('prize-pop').isVisible());
  await page.waitForTimeout(800);
  await page.screenshot({ path: review(`gacha-open-${info.project.name}.png`) });
  await expect.poll(() => screen(page), { timeout: 15000 }).toBe('plaza');
  await expect.poll(async () => (await debug(page)).names, { timeout: 15000 }).toContain('ちゅう');
  await expect(page.getByTestId('go-word')).toBeEnabled();
  await hold(page, '[data-testid=moon]', 1150);
  await page.getByTestId('moon-confirm').click();
  await page.getByTestId('shutter').click();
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
  const errors = await boot(page, seed((s) => ({ ...s, opened: 3, settings: { ...s.settings, timeLimit: 0 },
    today: { ...s.today, sessions: 2, plays: { ...s.today.plays, word: 1, feed: 1, peek: 0 }, words: ['w_apple', 'w_dog', 'w_train', 'w_red'], counts: [1, 2, 2] } })));
  await openParent(page);
  await page.getByTestId('parent-tab-settings').click();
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

// ---------------------------------------------------------------- v1.1 voices
const CHAT = process.env.CHAT_DIR;
const v11 = (name: string, info: { project: { name: string } }) => (CHAT ? join(CHAT, name) : review(`${info.project.name}-${name}`));

/** No element sticks out sideways (no horizontal scroll) on the current screen. */
async function noSideways(page: import('@playwright/test').Page, what: string) {
  const o = await page.evaluate(() => {
    const w = window.innerWidth;
    const wide = [...document.querySelectorAll<HTMLElement>('body *')].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && (r.right > w + 1 || r.left < -1) && getComputedStyle(e).position !== 'fixed'
        && !e.closest('.sky, .plaza-canvas');
    }).map((e) => `${e.tagName}.${e.className}`);
    const scroller = [...document.querySelectorAll<HTMLElement>('.parent, body, html')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className || e.tagName);
    return { wide: wide.slice(0, 5), scroller };
  });
  expect(o.scroller, `${what}: horizontal scroll`).toEqual([]);
  expect(o.wide, `${what}: sticking out`).toEqual([]);
}

test('v1.1 voices: every cue plays from real files, credits in the parent gate only', async ({ page }, info) => {
  const fetched: string[] = [];
  page.on('response', (r) => { if (r.url().includes('/voices/')) fetched.push(`${r.status()} ${r.url()}`); });
  const errors = await boot(page, seed((s) => ({ ...s, opened: 11, settings: { ...s.settings, crowd: 12, timeLimit: 0, level: 1 } })));
  // first tap unlocks audio: welcome (いおくん、いらっしゃーい！ / いらっしゃーい！ ...)
  const g = (await debug(page)).grounded;
  await tapActor(page, g[0]);
  await expect.poll(() => page.evaluate(() => window.__iokun.voiceStarted()), { timeout: 15000 }).toBeGreaterThan(0);
  await page.waitForTimeout(2500);
  // the child screen shows no credits and no words
  await expect(page.getByTestId('voice-credits')).toHaveCount(0);
  expect(await page.locator('.dock').innerText()).not.toMatch(/[぀-ヿ一-鿿A-Za-z0-9]/);
  await noSideways(page, 'plaza');
  // friends answer in their own voice
  await expect.poll(async () => {
    await tapActor(page, (await debug(page)).grounded[1]);
    return (await spoken(page)).some((s) => /\.greet[12]$/.test(s));
  }, { timeout: 15000 }).toBe(true);
  await page.waitForTimeout(500);
  if (info.project.name.includes('1024')) await page.screenshot({ path: v11('iokun-v1.1-live-plaza.png', info) });
  else await page.screenshot({ path: review(`v11-plaza-${info.project.name}.png`) });
  // a ことば round: ask → (child) → そう！ name → praise
  await page.getByTestId('go-word').click();
  await page.waitForFunction(() => window.__iokun.spoken().some((s) => /^word\.\w+\.ask\d$/.test(s)));
  await noSideways(page, 'word');
  const before = await page.evaluate(() => window.__iokun.voiceStarted());
  await tapUntil(page, '.card[data-target]', async () => (await roundsLeft(page)) < 4);
  const said = await spoken(page);
  expect(said.some((s) => s.startsWith('found.'))).toBe(true);
  expect(said.some((s) => s.startsWith('praise.') || s.startsWith('io.'))).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__iokun.voiceStarted()), { timeout: 10000 }).toBeGreaterThan(before + 1);
  // parent gate: credits listed cleanly at the bottom
  await openParent(page);
  await page.getByTestId('parent-tab-settings').click();
  const credits = page.getByTestId('voice-credits');
  await credits.scrollIntoViewIfNeeded();
  const text = await credits.innerText();
  for (const c of ['AivisSpeech 花音', 'VOICEVOX:あんこもん', 'VOICEVOX:春歌ナナ', 'VOICEVOX:玄野武宏', 'VOICEVOX:九州そら', 'VOICEVOX:満別花丸',
    'VOICEVOX:中国うさぎ', 'VOICEVOX:琴詠ニア', 'VOICEVOX:ブイブイ・コバコ', 'VOICEVOX:小夜/SAYO', 'VOICEVOX:麒ヶ島宗麟',
    'VOICEVOX:ナースロボ＿タイプＴ', 'VOICEVOX:WhiteCUL']) expect(text).toContain(c);
  expect(text).not.toMatch(/もち子/);
  await noSideways(page, 'parent');
  await page.waitForTimeout(400);
  if (info.project.name.startsWith('portrait')) await page.screenshot({ path: v11('iokun-v1.1-parent-credits.png', info) });
  else await page.screenshot({ path: review(`v11-credits-${info.project.name}.png`) });
  // every voice file the app asked for was served
  expect(fetched.filter((f) => !f.startsWith('200') && !f.startsWith('304'))).toEqual([]);
  expect(fetched.length).toBeGreaterThan(3);
  expect(errors).toEqual([]);
});
