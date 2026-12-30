import { expect, test, type Page } from '@playwright/test';
import { join } from 'node:path';
import { noteWord } from '../src/logic/save';
import { boot, debug, hold, roundsLeft, screen, seed, tapUntil } from './helpers';

const shots = process.env.IOKUN_V20B_SHOTS;
const child = (page: Page) => page.locator('.app');
const progress = (page: Page) => page.evaluate(() => window.__iokun.save());

async function assertChildScreen(page: Page) {
  expect(await child(page).innerText()).not.toMatch(/[ぁ-ヿ一-龯A-Za-z0-9]/u);
  await expect(child(page).locator('a[href]')).toHaveCount(0);
  expect(await child(page).evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}

test('four-area delivery, music, two-word choices, sharing and bedtime train', async ({page}, info) => {
  const errors = await boot(page, seed(s => ({
    ...['w_eat', 'w_large', 'w_bread', 'w_apple', 'w_red', 'w_car'].reduce((save, word) => noteWord(save, word), s), zpd: {...s.zpd, word: {level:4,hist:[]}, feed:{level:4,hist:[]}},
    settings:{...s.settings, timeLimit:0, voice:false, music:false},
  })));
  const takeShots = shots && info.project.name === 'landscape-1024x768';
  const visit = async (vehicle: string, zone: string, cargo = false) => {
    await page.getByTestId(`go-${vehicle}`).click();
    if (cargo) await page.getByTestId('ride-load').click();
    await page.getByTestId('ride-depart').click();
    await page.getByTestId('ride-deliver').click();
    await expect(child(page)).toHaveAttribute('data-zone', zone);
    await expect(child(page)).toHaveAttribute('data-screen', 'plaza');
  };
  const measure = async (zone: string) => {
    await page.waitForTimeout(2150);
    await expect.poll(async () => (await debug(page)).fps, { timeout: 8000 }).toBeGreaterThanOrEqual(58);
    const d = await debug(page);
    console.log(info.project.name, zone, d.gpu, JSON.stringify({
      calls:d.calls, triangles:d.triangles, fps:d.fps, geometries:d.geometries, textures:d.textures,
    }));
    expect(d.webgl2).toBe(true);
    if (process.platform === 'win32' && !process.env.CI) expect(d.gpu).toMatch(/AMD Radeon 780M.*D3D11/i);
    expect(d.calls).toBeGreaterThan(0);
    expect(d.calls).toBeLessThanOrEqual(150);
    expect(d.triangles).toBeLessThanOrEqual(180000);
    return d;
  };

  await measure('plaza');
  await visit('train', 'forest');
  await measure('forest');
  await visit('truck', 'harbor');
  await measure('harbor');
  await visit('truck', 'plaza');

  await page.getByTestId('go-bake').click();
  for (let i = 0; i < 3; i++) await page.getByTestId('knead').click();
  await page.getByTestId('top-strawberry').click();
  await page.getByTestId('bake-oven').click();
  await page.getByTestId('bake-done').click();
  await visit('airship', 'camp', true);
  await measure('camp');
  expect((await progress(page)).today).toMatchObject({trips:{camp:1},visits:{plaza:1,forest:1,harbor:1,camp:1}});
  await assertChildScreen(page);
  if (takeShots) await page.screenshot({path:join(shots!, 'iokun-v20b-starry-camp.png'),animations:'disabled'});

  await page.getByTestId('feature-fire').click();
  await page.getByTestId('go-music').click();
  await expect(page.getByTestId('music-band')).toBeVisible();
  for (const i of [2, 1, 4, 0, 3, 0]) await page.getByTestId(`instrument-${i}`).click();
  await assertChildScreen(page);
  if (takeShots) await page.screenshot({path:join(shots!, 'iokun-v20b-music-band.png'),animations:'disabled'});
  await page.getByTestId('adventure-exit').click();
  await expect(page.getByTestId('music-band')).toBeVisible();
  await hold(page, '[data-testid=adventure-exit]', 750);

  await page.getByTestId('go-word').click();
  await expect(page.locator('.word')).toHaveAttribute('data-level', '4');
  await assertChildScreen(page);
  const phrase = takeShots ? await page.screenshot({animations:'disabled'}) : null;
  await tapUntil(page, '.word [data-word]:not([data-target])', () => page.locator('.word [data-target].glow').isVisible());
  await expect(page.locator('.word [data-target]')).toHaveClass(/glow/);
  while (await screen(page) === 'word') {
    const left = await roundsLeft(page);
    await tapUntil(page, '.word [data-target]', async () => (await roundsLeft(page)) < left || await screen(page) !== 'word');
  }

  await visit('truck', 'harbor');
  await page.getByTestId('go-feed').click();
  await expect(page.getByTestId('sharing')).toBeVisible();
  // v2.1: the first sharing round is two each; a friend with enough only smiles
  await page.getByTestId('share-seat-0').click();
  await page.getByTestId('share-seat-0').click();
  await expect(page.getByTestId('share-seat-0')).toHaveAttribute('data-served', 'true');
  await page.getByTestId('share-seat-0').click();
  await expect(page.getByTestId('share-seat-1')).toHaveAttribute('data-served', 'false');
  await assertChildScreen(page);
  if (takeShots && phrase) {
    const share = await page.screenshot({animations:'disabled'});
    const sheet = await page.context().newPage();
    await sheet.setViewportSize({width: 1024, height:384});
    await sheet.setContent(`<div style="display:flex;position:fixed;inset:0">${[phrase,share].map(image =>
      `<img style="width:50%;height:100%" src="data:image/png;base64,${image.toString('base64')}">`).join('')}</div>`);
    await sheet.screenshot({path:join(shots!, 'iokun-v20b-two-word-share.png')});
    await sheet.close();
  }
  await page.getByTestId('share-seat-1').click();
  await page.getByTestId('share-seat-1').click();
  await expect.poll(async () => (await progress(page)).today.counts.at(-1)).toBe(4);
  while (await screen(page) === 'feed') {
    const left = await roundsLeft(page);
    await tapUntil(page, '[data-testid=share-seat-0]', async () =>
      (await page.getByTestId('share-seat-0').getAttribute('data-served')) === 'true');
    await tapUntil(page, '[data-testid=share-seat-1]', async () => (await roundsLeft(page)) < left || await screen(page) !== 'feed');
  }

  // Resource counts at the same camera/zone must settle after repeated returns.
  const cdp = await page.context().newCDPSession(page);
  const heapSize = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    return (await cdp.send('Runtime.getHeapUsage')).usedSize;
  };
  let heap = 0;
  const resourceCounts = new Map<string, {geometries:number;textures:number}>();
  for (let cycle = 0; cycle < 4; cycle++) {
    for (const [vehicle, zone] of [
      ['train','forest'], ['airship','camp'], ['truck','harbor'], ['truck','plaza'],
    ] as const) {
      await visit(vehicle, zone);
      await page.waitForTimeout(450);
      const {geometries, textures} = await debug(page);
      if (cycle < 2) {
        // Keep the high-water mark across both warmup visits. A geometry
        // outside the camera on one warmup can first be rendered on the other.
        const warmed = resourceCounts.get(zone);
        resourceCounts.set(zone, {
          geometries: Math.max(geometries, warmed?.geometries ?? 0),
          textures: Math.max(textures, warmed?.textures ?? 0),
        });
      } else {
        const baseline = resourceCounts.get(zone)!;
        expect(geometries, `${zone} geometry count across returns`).toBeLessThanOrEqual(baseline.geometries);
        expect(textures, `${zone} texture count across returns`).toBeLessThanOrEqual(baseline.textures);
      }
    }
    if (cycle === 1) heap = await heapSize();
    if (cycle === 3) expect(await heapSize()).toBeLessThanOrEqual(heap + 4 * 1024 ** 2);
  }
  console.log(info.project.name, 'post-warmup GPU resource counts', Object.fromEntries(resourceCounts));
  await cdp.detach();
  await page.getByTestId('delivery-capsule').click();
  await tapUntil(page, '[data-testid=gacha-handle]', () => page.getByTestId('gacha-capsule').isVisible());
  await tapUntil(page, '[data-testid=gacha-capsule]', async () => (await progress(page)).opened === 1);
  await expect(page.getByTestId('go-word')).toBeEnabled();
  if (await page.getByTestId('picnic-skip').isVisible()) {
    await hold(page, '[data-testid=picnic-skip]', 750);
    await expect(page.getByTestId('picnic-invite')).toHaveCount(0);
  }
  await hold(page, '[data-testid=moon]', 1000);
  await page.getByTestId('moon-confirm').click();
  await page.getByTestId('shutter').click();
  await expect(page.getByTestId('night-train')).toBeVisible();
  await expect(child(page)).toHaveAttribute('data-closing','tuck');
  await expect(child(page)).toHaveAttribute('data-zone','camp');
  expect((await progress(page)).today.asleep).toBe(true);
  await page.reload();
  await expect(child(page)).toHaveAttribute('data-closing','asleep');
  await assertChildScreen(page);
  expect(errors).toEqual([]);
});

test('the last capsule starts the finale and a later delivery adds a special bread', async ({page}, info) => {
  const errors = await boot(page, seed(s => ({...s, zone:'camp', opened:62, legacyBase:11, v2Opened:51,
    pendingCapsule:true, basket:[{shape:'round'}], settings:{...s.settings,timeLimit:0,voice:false,music:false}})));
  const open = async (count: number) => {
    await tapUntil(page, '[data-testid=gacha-handle]', () => page.getByTestId('gacha-capsule').isVisible());
    await tapUntil(page, '[data-testid=gacha-capsule]', async () => (await progress(page)).opened === count);
  };
  await open(63);
  await expect(page.getByTestId('band-finale')).toBeVisible();
  const d = await debug(page);
  expect(d.calls).toBeLessThanOrEqual(150);
  expect(d.triangles).toBeLessThanOrEqual(180000);
  console.log(info.project.name, 'camp with all capsule prizes', {calls:d.calls,triangles:d.triangles,fps:d.fps});
  await page.getByTestId('band-finale').click();
  await expect(page.getByTestId('music-band')).toBeVisible();
  await hold(page, '[data-testid=adventure-exit]', 750);
  await page.getByTestId('go-train').click();
  await page.getByTestId('ride-load').click();
  await page.getByTestId('ride-depart').click();
  await page.getByTestId('ride-deliver').click();
  await page.getByTestId('open-bread-shelf').click();
  const shelf = page.getByTestId('bread-shelf');
  await shelf.getByRole('button', { name: 'きょうの とくせいぱん' }).click();
  await expect(shelf.getByRole('button', { name: 'うさぎの ぱん' })).toBeVisible();
  expect(await progress(page)).toMatchObject({opened:64,v2Opened:52,specialBreads:{count:1}});
  expect(errors).toEqual([]);
});
