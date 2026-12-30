// v2.1 「手応えのある L2〜L4」: the new rounds on real screens — big targets, no words,
// nothing cut off — plus the parents' per-play levels. IOKUN_SHOTS_21=<dir> saves pictures.
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Save } from '../src/logic/save';
import { boot, openParent, roundsLeft, seed, spoken, tapUntil } from './helpers';

const shots = process.env.IOKUN_SHOTS_21;
const quiet = (patch: (s: Save) => Save = s => s, voice = false) =>
  seed(s => patch({ ...s, settings: { ...s.settings, timeLimit: 0, voice, music: false } }));
const at = (s: Save, levels: Partial<Record<keyof Save['zpd'], number>>): Save =>
  ({ ...s, zpd: { ...s.zpd, ...Object.fromEntries(Object.entries(levels).map(([k, level]) => [k, { level, hist: [] }])) } });

async function shot(page: Page, name: string, project: string) {
  if (!shots) return;
  mkdirSync(shots, { recursive: true });
  await page.screenshot({ path: join(shots, `v21-${name}-${project}.png`), animations: 'disabled' });
}

/** Every target is at least `min` px, fully on screen, and no two overlap. */
async function bigTargets(page: Page, selector: string, min = 96) {
  const vp = page.viewportSize()!;
  const boxes = await page.locator(selector).evaluateAll(els => els.map(e => {
    const r = e.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  }));
  expect(boxes.length, selector).toBeGreaterThan(0);
  for (const b of boxes) {
    expect(Math.min(b.w, b.h), `${selector} size`).toBeGreaterThanOrEqual(min);
    expect(b.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
    expect(b.y, `${selector} top`).toBeGreaterThanOrEqual(-0.5);
    expect(b.x + b.w, `${selector} right`).toBeLessThanOrEqual(vp.width + 0.5);
    expect(b.y + b.h, `${selector} bottom`).toBeLessThanOrEqual(vp.height + 0.5);
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], c = boxes[j];
    const ox = Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x);
    const oy = Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y);
    expect(ox > 2 && oy > 2, `${selector} ${i} overlaps ${j}`).toBe(false);
  }
}

/** Child screens show pictures only: no visible letters anywhere in the game layer. */
async function noWords(page: Page, selector: string) {
  const text = await page.locator(selector).first().evaluate(el => (el as HTMLElement).innerText.replace(/[\s\p{Extended_Pictographic}\uFE0F\u200D]/gu, ''));
  expect(text, `${selector} shows no words`).toBe('');
}

const centre = async (page: Page, selector: string) => {
  const b = (await page.locator(selector).first().boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
};

test('パンを どうぞ L2: two from a plate of more, spare buns only wiggle', async ({ page }, info) => {
  const errors = await boot(page, quiet(s => at(s, { feed: 2 })));
  await page.getByTestId('go-feed').click();
  await expect(page.locator('.game.feed')).toHaveAttribute('data-need', '2');
  const plate = Number(await page.locator('.game.feed').getAttribute('data-plate'));
  expect(plate).toBeGreaterThan(2);
  await page.waitForTimeout(400);
  await bigTargets(page, '.bun', 110);
  await noWords(page, '.game.feed');
  await shot(page, 'feed-L2', info.project.name);
  for (let i = 0; i < 2; i++) { await centre(page, `.bun[data-bun="${i}"]`); await page.waitForTimeout(250); }
  await expect(page.locator('.wish i.on')).toHaveCount(2, { timeout: 6000 });
  await centre(page, `.bun[data-bun="${plate - 1}"]`);
  expect(await page.locator('.bun.gone').count()).toBe(2);
  await expect.poll(() => roundsLeft(page), { timeout: 15000 }).toBe(3);
  expect(errors).toEqual([]);
});

test('パンを どうぞ L3: count three out of four, then pick the plate with just that many', async ({ page }, info) => {
  const errors = await boot(page, quiet(s => at(s, { feed: 3 }), true));
  await page.getByTestId('go-feed').click();
  await expect(page.locator('.game.feed')).toHaveAttribute('data-plate', '4');
  await page.waitForTimeout(400);
  await bigTargets(page, '.bun', 110);
  await shot(page, 'feed-L3-four', info.project.name);
  for (let i = 0; i < 3; i++) { await centre(page, `.bun[data-bun="${i}"]`); await page.waitForTimeout(250); }
  await expect(page.locator('.wish i.on')).toHaveCount(3, { timeout: 8000 });
  await expect.poll(() => roundsLeft(page), { timeout: 15000 }).toBe(3);
  const game = page.locator('[data-mode=trays]');
  await expect(game).toBeVisible();
  await page.waitForTimeout(400);
  await bigTargets(page, '.feed-tray', 104);
  await noWords(page, '.trays-game');
  await shot(page, 'feed-L3-trays', info.project.name);
  const need = Number(await game.getAttribute('data-need'));
  const wrong = page.locator(`.feed-tray:not([data-count="${need}"])`).first();
  await expect.poll(async () => (await spoken(page)).includes(`feed.ask${need}`), { timeout: 8000 }).toBe(true);
  await wrong.click();
  await expect.poll(async () => (await spoken(page)).filter(s => s === `feed.ask${need}`).length, { timeout: 8000 }).toBeGreaterThanOrEqual(2);
  // the plate is counted aloud and the wish asked again; then the right plate is eaten
  await tapUntil(page, `.feed-tray[data-count="${need}"]`, async () => (await page.locator('.wish i.on').count()) > 0, 20000);
  await expect(page.locator('.wish i.on')).toHaveCount(need, { timeout: 10000 });
  await expect.poll(() => roundsLeft(page), { timeout: 20000 }).toBe(2);
  await expect(page.locator('.game.feed')).toHaveAttribute('data-plate', '5');
  await page.waitForTimeout(400);
  await bigTargets(page, '.bun', 96);
  await shot(page, 'feed-L3-five', info.project.name);
  expect(errors).toEqual([]);
});

test('パンを どうぞ L4: two each, then one each, handed to each friend', async ({ page }, info) => {
  const errors = await boot(page, quiet(s => at(s, { feed: 4 })));
  await page.getByTestId('go-feed').click();
  await expect(page.getByTestId('sharing')).toHaveAttribute('data-per', '2');
  await page.waitForTimeout(400);
  await bigTargets(page, '.share-seat', 120);
  await bigTargets(page, '[data-testid=share-bread]', 130);
  await noWords(page, '.sharing');
  await shot(page, 'feed-L4-two-each', info.project.name);
  for (const seat of [0, 1, 0, 1]) await page.getByTestId(`share-seat-${seat}`).click();
  await expect(page.locator('[data-served=true]')).toHaveCount(2);
  await expect.poll(() => roundsLeft(page), { timeout: 15000 }).toBe(3);
  await expect(page.getByTestId('sharing')).toHaveAttribute('data-per', '1');
  await page.getByTestId('share-seat-0').click();
  await page.getByTestId('share-seat-1').click();
  await expect.poll(() => roundsLeft(page), { timeout: 15000 }).toBe(2);
  expect(errors).toEqual([]);
});

test('ぴったんこ L4: colour × shape, only the exact piece fits', async ({ page }, info) => {
  const errors = await boot(page, quiet(s => at({ ...s, zone: 'forest' }, { match: 4 })));
  await page.getByTestId('go-match').click();
  // The first seed offers colour × shape, then colour, colour × shape and category.
  await expect(page.getByTestId('game-match')).toHaveAttribute('data-axis', 'combo', { timeout: 8000 });
  await page.waitForTimeout(400);
  await bigTargets(page, '.match-tray', 104);
  await noWords(page, '[data-testid=game-match]');
  await shot(page, 'match-L4-combo', info.project.name);
  const t = await page.getByTestId('match-sample').getAttribute('data-target');
  await page.locator(`[data-option="${t}"]`).click();
  for (const axis of ['color', 'combo']) {
    await expect(page.getByTestId('game-match')).toHaveAttribute('data-axis', axis, { timeout: 8000 });
    const target = await page.getByTestId('match-sample').getAttribute('data-target');
    await page.locator(`[data-option="${target}"]`).click();
  }
  await expect(page.getByTestId('game-match')).toHaveAttribute('data-axis', 'category');
  await bigTargets(page, '.match-tray', 104);
  await noWords(page, '[data-testid=game-match]');
  await shot(page, 'match-L4-category', info.project.name);
  const categoryTarget = await page.getByTestId('match-sample').getAttribute('data-target');
  await page.locator(`[data-option="${categoryTarget}"]`).click();
  await expect.poll(async () => (await spoken(page)).filter(s => s === 'match.done').length, { timeout: 8000 }).toBe(4);
  expect(errors).toEqual([]);
});

test('いない いない ばあ L4: the hiding places swap once, the friend is found where it went', async ({ page }, info) => {
  const errors = await boot(page, quiet(s => at(s, { peek: 4 })));
  await page.getByTestId('go-peek').click();
  await expect(page.locator('.game.peek.shuffle')).toBeVisible();
  await expect(page.locator('.game.peek')).toHaveAttribute('data-swapped', 'true', { timeout: 15000 });
  await expect.poll(async () => (await spoken(page)).some(s => /^where[12]\./.test(s)), { timeout: 10000 }).toBe(true);
  await page.waitForTimeout(300);
  await bigTargets(page, '.hide-spot', 104);
  await noWords(page, '.game.peek');
  await shot(page, 'peek-L4-swapped', info.project.name);
  // the friend's bush really moved: it is no longer where it was drawn
  const moved = await page.locator('.hide-spot[data-target]').evaluate(el => getComputedStyle(el).translate);
  expect(moved).not.toBe('none');
  expect(moved).not.toMatch(/^0px/);
  await centre(page, '.hide-spot[data-target]');
  await expect.poll(async () => (await spoken(page)).some(s => s.endsWith('.baa')), { timeout: 8000 }).toBe(true);
  expect(errors).toEqual([]);
});

test('おかたづけ L4 and のりもの L3: five things into three boxes, pack the marked boxes', async ({ page }, info) => {
  const errors = await boot(page, quiet(s => at({ ...s, zone: 'harbor' }, { wash: 4, ride: 3 }), true));
  await page.getByTestId('go-wash').click();
  await page.getByTestId('wash-toys').click();
  await expect(page.getByTestId('toy-sort')).toHaveAttribute('data-boxes', '3');
  await page.waitForTimeout(300);
  await bigTargets(page, '.sort-box', 96);
  await shot(page, 'wash-L4-sort', info.project.name);
  for (let i = 0; i < 5; i++) {
    const box = await page.locator('.sort-toy').getAttribute('data-box');
    await page.getByTestId(`sort-box-${box}`).click();
    await page.waitForTimeout(200);
  }
  await expect.poll(() => page.evaluate(() => window.__iokun.save().today.rounds?.wash ?? 0), { timeout: 8000 }).toBe(1);
  expect((await page.evaluate(() => window.__iokun.save().zpd.wash.hist)).at(-1)?.firstTry).toBe(true);
  await page.reload();
  await page.waitForFunction(() => (window.__iokun?.plaza()?.calls ?? 0) > 0);
  // ride L3 from the harbor: pack the two marked boxes, then leave
  await page.getByTestId('go-truck').click();
  await expect(page.getByTestId('pack')).toBeVisible();
  await page.waitForTimeout(300);
  await bigTargets(page, '.pack-box', 96);
  await shot(page, 'ride-L3-pack', info.project.name);
  const slots = await page.locator('.pack-slot .combo-shape').evaluateAll(els => els.map(e => `${e.getAttribute('data-shape')}${e.getAttribute('data-color')}`));
  expect(slots).toHaveLength(2);
  for (const mark of slots) {
    const [shape, color] = mark.split('');
    await page.locator(`.pack-box:has(.combo-shape[data-shape="${shape}"][data-color="${color}"])`).click();
  }
  await expect(page.getByTestId('ride-depart')).toBeVisible({ timeout: 5000 });
  await page.getByTestId('ride-depart').click();
  await page.getByTestId('ride-deliver').click({ timeout: 15000 });
  expect((await page.evaluate(() => window.__iokun.save().zpd.ride.hist)).at(-1)?.firstTry).toBe(true);
  expect(errors).toEqual([]);
});

test('パンづくり L4: a big order card with dough colour, shape and topping', async ({ page }, info) => {
  const errors = await boot(page, quiet(s => at(s, { bake: 4 }), true));
  await page.getByTestId('go-bake').click();
  for (let i = 0; i < 3; i++) await page.getByTestId('knead').click();
  await expect(page.getByTestId('bake-request')).toBeVisible();
  await page.waitForTimeout(300);
  await bigTargets(page, '.dough-color');
  await bigTargets(page, '.shape-row .ingredient');
  await bigTargets(page, '.topping-row .ingredient');
  await shot(page, 'bake-L4-order', info.project.name);
  const card = (await page.getByTestId('bake-request').boundingBox())!;
  expect(card.width).toBeGreaterThanOrEqual(100);
  expect(card.y).toBeGreaterThanOrEqual(0);
  // bake exactly the order: shape, dough and topping from the card
  const shown = page.getByTestId('bake-request').locator('.bread-art');
  const classes = (await shown.getAttribute('class'))?.split(' ') ?? [];
  const shape = classes.find(c => c.startsWith('shape-'));
  const color = classes.find(c => c.startsWith('dough-'));
  const topping = await shown.locator('b').textContent();
  const ingredient = page.locator('[data-testid^=top-]').filter({ hasText: topping! });
  await page.getByTestId(shape!).click();
  await page.getByTestId(color!).click();
  await ingredient.click();
  await page.getByTestId('bake-oven').click();
  await expect(page.locator('.oven-bread.baked.matched')).toBeVisible({ timeout: 6000 });
  await expect.poll(async () => (await spoken(page)).includes('praise.pittanko')).toBe(true);
  await shot(page, 'bake-L4-matched', info.project.name);
  expect((await page.evaluate(() => window.__iokun.save().zpd.bake.hist)).at(-1)?.firstTry).toBe(true);
  expect(errors).toEqual([]);
});

test('parents: every play’s level, one-tap step-up for all, and one play up or down', async ({ page }, info) => {
  const errors = await boot(page, quiet(s => at(s, { word: 0, feed: 1, peek: 2, match: 1, wash: 1, bake: 1, ride: 1 })));
  await openParent(page);
  await page.getByTestId('parent-tab-play').click();
  const panel = page.getByTestId('parent-levels');
  await panel.scrollIntoViewIfNeeded();
  await expect(page.getByTestId('level-word')).toHaveText('Lv.0');
  await page.getByTestId('level-step').click();
  for (const k of ['word', 'feed', 'peek', 'match', 'wash', 'bake', 'ride']) await expect(page.getByTestId(`level-${k}`)).toHaveText('Lv.2');
  await page.getByTestId('level-up-feed').click();
  await page.getByTestId('level-up-feed').click();
  await expect(page.getByTestId('level-feed')).toHaveText('Lv.4');
  await expect(page.getByTestId('level-up-feed')).toBeEnabled();
  await page.getByTestId('level-down-word').click();
  await expect(page.getByTestId('level-word')).toHaveText('Lv.1');
  await expect(page.getByTestId('level-auto')).toHaveAttribute('aria-pressed', 'true');
  await panel.scrollIntoViewIfNeeded();
  if (shots) {
    mkdirSync(shots, { recursive: true });
    // The panel scrolls on short screens. Capture all seven rows in one image.
    const viewport = page.viewportSize()!;
    const height = Math.ceil((await panel.boundingBox())!.height) + 16;
    if (height > viewport.height) {
      await page.setViewportSize({ width: viewport.width, height });
      await panel.scrollIntoViewIfNeeded();
    }
    await panel.screenshot({ path: join(shots, `v21-parent-levels-${info.project.name}.png`) });
    if (height > viewport.height) await page.setViewportSize(viewport);
  }
  await page.getByTestId('level-big').click();
  await expect(page.getByTestId('level-word')).toHaveText('Lv.3');
  await expect(page.getByTestId('level-feed')).toHaveText('Lv.4');
  const save = await page.evaluate(() => window.__iokun.save());
  expect(save.settings.level).toBe('auto');
  expect(Object.values(save.zpd).every(z => z.level >= 3)).toBe(true);
  expect(errors).toEqual([]);
});
