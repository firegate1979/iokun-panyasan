import { expect, test } from '@playwright/test';
import {
  boot, debug, deliverCapsule, expectBigAndVisible, hold, jpegWithExif, openParent, roundsLeft, screen, seed, spoken, tapActor, tapUntil,
} from './helpers';

const unlimited = () => seed((s) => ({ ...s, settings: { ...s.settings, timeLimit: 0 } }));

test('@live 3D plaza: WebGL2 on the real GPU, friends walk, a tap makes them jump and answer', async ({ page }) => {
  const errors = await boot(page);
  const d = await debug(page);
  expect(d.webgl2).toBe(true);
  if (process.platform === 'win32' && !process.env.CI) {
    expect(d.gpu).toMatch(/D3D11/);
    expect(d.gpu).not.toMatch(/SwiftShader|llvmpipe|Software/i);
  }
  for (const n of ['くるりごう', 'こむぎ', 'みみ', 'ぱお', 'ぴよ', 'けろ', 'ごとごと']) expect(d.names).toContain(n);
  // they walk around on their own
  const before = await page.evaluate(() => window.__iokun.plaza()!.grounded.map((i) => window.__iokun.screenOf(i)!));
  await page.waitForTimeout(3500);
  const after = await page.evaluate(() => window.__iokun.plaza()!.grounded.map((i) => window.__iokun.screenOf(i)!));
  const moved = before.filter((p, i) => Math.hypot(p[0] - after[i][0], p[1] - after[i][1]) > 4).length;
  expect(moved).toBeGreaterThan(0);
  // the canvas is really drawn (not blank)
  const shot = await page.locator('[data-testid=plaza]').screenshot();
  expect(shot.length).toBeGreaterThan(20000);
  // a tap answers with a jump and the friend's name
  await page.waitForFunction(() => window.__iokun.plaza()!.grounded.length >= 6);
  const i = (await debug(page)).grounded[0];
  const id = (await debug(page)).ids[i];
  await expect.poll(async () => {
    await tapActor(page, i);
    return (await spoken(page)).some((s) => s === `${id}.greet1` || s === `${id}.greet2`);
  }, { timeout: 15000 }).toBe(true);
  // child UI: big icon buttons, no text
  await expectBigAndVisible(page, '.dock-btn');
  await expectBigAndVisible(page, '[data-testid=moon]', 66);
  expect(await page.locator('.dock').innerText()).not.toMatch(/[぀-ヿ一-鿿A-Za-z0-9]/);
  await expect.poll(() => page.evaluate(() => window.__iokun.voiceStarted()), { timeout: 15000 }).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('ことば session → capsule → new 3D friend → bedtime ritual → locked until the parent wakes it', async ({ page }) => {
  const errors = await boot(page);
  await page.getByTestId('go-word').click();
  await expect(page.getByTestId('game-word')).toBeVisible();
  await expectBigAndVisible(page, '.card');
  // pictures only: no letters, kana, kanji or digits on the child screen
  expect(await page.locator('.game').innerText()).not.toMatch(/[぀-ヿ一-鿿A-Za-z0-9]/);
  // the remaining-bread row never slides under the moon or the parent key
  const tok = (await page.getByTestId('round-tokens').boundingBox())!;
  for (const id of ['moon', 'parent-gate']) {
    const b = (await page.getByTestId(id).boundingBox())!;
    const overlap = tok.x < b.x + b.width && b.x < tok.x + tok.width && tok.y < b.y + b.height && b.y < tok.y + tok.height;
    expect(overlap, `round tokens overlap ${id}`).toBe(false);
  }
  // a wrong card first: it is named, the answer glows, nothing negative
  await page.waitForFunction(() => window.__iokun.spoken().some((s) => /^word\.\w+\.ask\d$/.test(s)));
  const wrong = page.locator('.card:not([data-target])').first();
  await tapUntil(page, '.card:not([data-target])', async () => (await page.locator('.card.glow').count()) > 0);
  await expect(page.locator('.card.glow[data-target]')).toHaveCount(1);
  expect((await spoken(page)).some((s) => s.endsWith('.that'))).toBe(true);
  void wrong;
  for (let r = 4; r >= 1; r--) {
    await tapUntil(page, '.card[data-target]', async () => (await roundsLeft(page)) < r || (await screen(page)) !== 'word');
  }
  await deliverCapsule(page);
  await expect(page.getByTestId('gacha')).toBeVisible();
  await expectBigAndVisible(page, '[data-testid=gacha-handle]');
  await expect(page.getByTestId('gacha-window').locator('svg')).toBeVisible();
  await tapUntil(page, '[data-testid=gacha-handle]', async () => page.getByTestId('gacha-capsule').isVisible());
  await expectBigAndVisible(page, '[data-testid=gacha-capsule]');
  await tapUntil(page, '[data-testid=gacha-capsule]', async () => (await screen(page)) === 'plaza');
  // the capsule falls into the 3D plaza and ぺん pops out
  await expect.poll(async () => (await debug(page)).names, { timeout: 15000 }).toContain('ぺん');
  // A capsule leaves the plaza open. Bedtime is a separate confirmation and shutter.
  await expect(page.getByTestId('go-word')).toBeEnabled();
  await hold(page, '[data-testid=moon]', 1150);
  await page.getByTestId('moon-confirm').click();
  await page.getByTestId('shutter').click();
  await expect.poll(async () => (await debug(page)).phase, { timeout: 20000 }).toBe('night');
  await expect.poll(async () => (await debug(page)).beds.length, { timeout: 10000 }).toBeGreaterThan(0);
  await expect(page.getByTestId('moon')).toHaveCount(0);
  await expect(page.locator('.dock')).toHaveCount(0);
  const total = (await debug(page)).beds.length;
  for (let k = 0; k < total; k++) {
    await expect.poll(async () => {
      const beds = (await debug(page)).beds;
      if (!beds.length) return 0;
      await tapActor(page, beds[0]);
      return (await debug(page)).beds.length;
    }, { timeout: 15000, message: `tuck ${k + 1}/${total}: ${(await debug(page)).states.join(' | ')}` }).toBeLessThan(total - k);
  }
  await expect.poll(() => page.evaluate(() => window.__iokun.save().today.asleep), { timeout: 15000 }).toBe(true);
  await expect(page.getByTestId('next-up')).toBeVisible({ timeout: 15000 });
  // after everyone sleeps, touches do nothing ("もっと！" cannot start)
  await expect.poll(() => spoken(page), { timeout: 17000 }).toContain('night.all');
  const said = (await spoken(page)).length;
  for (const i of (await debug(page)).grounded.slice(0, 2)) await tapActor(page, i);
  await page.mouse.click(page.viewportSize()!.width / 2, page.viewportSize()!.height / 2);
  await page.waitForTimeout(1200);
  expect((await spoken(page)).length).toBe(said);
  expect(await screen(page)).toBe('night');
  // still asleep after a reload
  await page.reload();
  await page.waitForFunction(() => (window.__iokun?.plaza()?.calls ?? 0) > 0);
  expect(await screen(page)).toBe('night');
  // the parent gate (long press + sum) wakes the bakery
  await openParent(page);
  await page.getByTestId('parent-tab-play').click();
  await page.getByTestId('wake').click();
  await expect.poll(() => screen(page)).toBe('plaza');
  await expect.poll(async () => (await debug(page)).phase).toBe('day');
  await expect(page.getByTestId('go-word')).toBeEnabled();
  expect(errors).toEqual([]);
});

test('パンを どうぞ is errorless and stops by itself', async ({ page }) => {
  const errors = await boot(page, unlimited());
  await page.getByTestId('go-feed').click();
  await expect(page.getByTestId('game-feed')).toBeVisible();
  await expectBigAndVisible(page, '.bun');
  for (let r = 4; r >= 1; r--) {
    // v2.0.1: buns answer the very first touch (no waiting for the opening words), so a
    // retry tap landing during the change of rounds already feeds the next friend.
    if ((await screen(page)) !== 'feed') break;
    r = Math.min(r, await roundsLeft(page));
    const need = Number(await page.locator('.game.feed').getAttribute('data-need', { timeout: 3000 }).catch(() => '0'));
    if (!need) break;
    await tapUntil(page, '.bun:not(.gone)', async () => (await roundsLeft(page)) < r || (await screen(page)) !== 'feed'
      || (await page.locator('.wish i.on').count()) >= need);
    // never more than asked for
    expect(await page.locator('.wish i.on').count()).toBeLessThanOrEqual(need);
    const extra = await page.locator('.bun:not(.gone)').first().boundingBox().catch(() => null);
    if (extra) await page.mouse.click(extra.x + extra.width / 2, extra.y + extra.height / 2);
    expect(await page.locator('.wish i.on').count()).toBeLessThanOrEqual(need);
    await expect.poll(async () => (await roundsLeft(page)) < r || (await screen(page)) !== 'feed', { timeout: 20000 }).toBe(true);
  }
  // the friend answers in its own voice, おねえさん counts
  expect((await spoken(page)).some((s) => s.endsWith('.full'))).toBe(true);
  expect((await spoken(page)).some((s) => s.startsWith('feed.count'))).toBe(true);
  await deliverCapsule(page);
  await expect(page.getByTestId('gacha')).toBeVisible();
  await tapUntil(page, '[data-testid=gacha-handle]', async () => page.getByTestId('gacha-capsule').isVisible());
  await tapUntil(page, '[data-testid=gacha-capsule]', async () => (await screen(page)) === 'plaza');
  await expect.poll(async () => (await debug(page)).dropping, { timeout: 15000 }).toBe(0);
  await expect.poll(async () => (await debug(page)).names, { timeout: 15000 }).toContain('ぺん');
  expect(errors).toEqual([]);
});

test('いない いない ばあ: butterflies instead of "wrong", always found', async ({ page }) => {
  const errors = await boot(page, unlimited());
  await tapUntil(page, '[data-testid=go-peek]', async () => (await screen(page)) === 'peek');
  await expectBigAndVisible(page, '.hide-spot');
  for (let r = 4; r >= 1; r--) {
    const empty = page.locator('.hide-spot:not([data-target])');
    if (r === 4 && (await empty.count())) {
      await tapUntil(page, '.hide-spot:not([data-target])', async () => (await page.locator('.butterfly, .hider.up:not([data-x])').count()) > 0
        && (await spoken(page)).some((s) => s === 'peek.butterfly' || s.endsWith('.hello')), 25000);
    }
    await tapUntil(page, '.hide-spot[data-target]', async () => (await roundsLeft(page)) < r || (await screen(page)) !== 'peek');
  }
  expect((await spoken(page)).some((s) => s.endsWith('.baa'))).toBe(true);
  expect((await spoken(page)).some((s) => s.startsWith('peek.found') || s === 'io.found')).toBe(true);
  await deliverCapsule(page);
  await expect(page.getByTestId('gacha')).toBeVisible();
  expect(errors).toEqual([]);
});

test('several fingers or a palm never advance a round', async ({ page }) => {
  const errors = await boot(page, unlimited());
  await page.getByTestId('go-word').click();
  await page.waitForFunction(() => window.__iokun.spoken().some((s) => /^word\.\w+\.ask\d$/.test(s)));
  await page.waitForTimeout(2500);
  const target = await page.locator('.card[data-target]').boundingBox();
  const other = await page.locator('.card:not([data-target])').first().boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const pt = (b: { x: number; y: number; width: number; height: number }, id: number) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2, id });
  for (let k = 0; k < 3; k++) {
    // palm: two contact points at once on the answer and next to it
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt(target!, 1), pt(other!, 2)] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    // two fingers that land one after the other
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt(target!, 3)] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt(target!, 3), { ...pt(other!, 4) }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [pt(other!, 4)] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  await page.waitForTimeout(1500);
  expect(await roundsLeft(page)).toBe(4);
  await expect(page.locator('.card.win')).toHaveCount(0);
  // a press starting in the 20px edge band never counts
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 8, y: target!.y + 10, id: 9 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  // one clean finger works
  await tapUntil(page, '.card[data-target]', async () => (await roundsLeft(page)) < 4);
  expect(errors).toEqual([]);
});

test('photo slot: EXIF removed, IndexedDB only, appears as a 3D photo stand and a round badge', async ({ page }) => {
  const errors = await boot(page, unlimited());
  await openParent(page);
  await page.getByTestId('parent-tab-settings').click();
  await expect(page.getByTestId('nickname')).toHaveText('いお');
  const jpeg = await jpegWithExif(page);
  expect(jpeg.includes(Buffer.from('GPSLatitude'))).toBe(true);
  await page.getByTestId('photo-input').setInputFiles({ name: 'toy.jpg', mimeType: 'image/jpeg', buffer: jpeg });
  await expect(page.locator('.slot.filled')).toHaveCount(1, { timeout: 15000 });
  const stored = await page.evaluate(() => new Promise<{ n: number; exif: boolean; gps: boolean; size: number; jpeg: boolean }>((resolve, reject) => {
    const req = indexedDB.open('iokun-photo-slots');
    req.onsuccess = () => {
      const all = req.result.transaction('slots').objectStore('slots').getAll();
      all.onsuccess = () => {
        const b = new Uint8Array(all.result[0].data);
        const s = String.fromCharCode(...b.slice(0, 4000));
        resolve({ n: all.result.length, exif: s.includes('Exif'), gps: s.includes('GPS'), size: b.length, jpeg: b[0] === 0xff && b[1] === 0xd8 });
      };
      all.onerror = () => reject(all.error);
    };
    req.onerror = () => reject(req.error);
  }));
  expect(stored).toMatchObject({ n: 1, exif: false, gps: false, jpeg: true });
  expect(stored.size).toBeGreaterThan(5000);
  const ls = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(ls).not.toMatch(/data:image|base64|GPS|Exif/);
  expect(await page.evaluate(async () => (await caches.keys()).length === 0 || (await Promise.all((await caches.keys()).map(async (k) =>
    (await (await caches.open(k)).keys()).some((r) => r.url.startsWith('blob:'))))).every((x) => !x))).toBe(true);
  await page.getByTestId('parent-close').click();
  await expect.poll(async () => (await debug(page)).photos, { timeout: 10000 }).toBe(1);
  expect((await debug(page)).names).toContain('なかま');
  // tapping the 3D photo stand answers
  const idx = (await debug(page)).ids.indexOf('photo');
  await expect.poll(async () => {
    await tapActor(page, idx);
    return (await spoken(page)).some((s) => s.startsWith('photo.greet'));
  }, { timeout: 15000 }).toBe(true);
  // the photo friend appears as the round badge in パンを どうぞ (4th round of the first session)
  await page.getByTestId('go-feed').click();
  for (let r = 4; r >= 2; r--) {
    const need = Number(await page.locator('.game.feed').getAttribute('data-need'));
    await tapUntil(page, '.bun:not(.gone)', async () => (await roundsLeft(page)) < r || (await page.locator('.wish i.on').count()) >= need);
    await expect.poll(() => roundsLeft(page), { timeout: 20000 }).toBeLessThan(r);
  }
  await expect(page.locator('.eater .photo-badge img')).toBeVisible();
  // delete one slot
  await page.getByTestId('moon').isVisible();
  await openParent(page);
  await page.getByTestId('parent-tab-settings').click();
  await page.getByTestId('slot-del-0').click();
  await expect(page.locator('.slot.filled')).toHaveCount(0);
  await page.getByTestId('parent-close').click();
  await expect.poll(async () => (await debug(page)).photos).toBe(0);
  expect(errors).toEqual([]);
});

test('the moon (press and hold) ends play from anywhere without losing anything', async ({ page }) => {
  const errors = await boot(page, unlimited());
  await page.getByTestId('go-peek').click();
  // a quick tap on the moon does nothing (protected against accidental taps)
  await page.getByTestId('moon').click();
  await page.waitForTimeout(600);
  expect(await screen(page)).toBe('peek');
  await hold(page, '[data-testid=moon]', 1300);
  await page.getByTestId('moon-confirm').click();
  await tapUntil(page, '[data-target=true]', async () => (await screen(page)) !== 'peek');
  await page.getByTestId('shutter').click();
  await expect.poll(() => screen(page)).toBe('night');
  await expect.poll(async () => (await debug(page)).phase, { timeout: 15000 }).toBe('night');
  expect(errors).toEqual([]);
});
