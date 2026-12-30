import { expect, type Page } from '@playwright/test';
import { freshSave, SAVE_KEY, WORK_SETS_KEY, type Save } from '../src/logic/save';

export type Debug = {
  geometries: number; textures: number; webgl2: boolean; gpu: string; calls: number; triangles: number; fps: number; phase: string; bedtime: boolean; shutterClosed: boolean;
  names: string[]; ids: string[]; photos: number; decos: string[]; sleeping: number; waitingForBed: number;
  playground: string | null; dropping: number; beds: number[]; grounded: number[]; states: string[];
};

declare global {
  interface Window {
    __iokun: {
      plaza: () => Debug | undefined;
      screenOf: (i: number) => [number, number, string] | undefined;
      tap: (i: number) => void;
      count: () => number;
      screen: () => string;
      save: () => Save;
      spoken: () => string[];
      voiceStarted: () => number;
      music: () => string;
      audio: () => string;
    };
  }
}

export function seed(patch: (s: Save) => Save = (s) => s): Save {
  return patch(freshSave());
}

/** Load the app (optionally with a seeded save) and collect console errors. */
export async function boot(page: Page, save?: Save, accelerateRide = true, workSets = false) {
  if (!workSets) await page.addInitScript(key => localStorage.setItem(key, 'off'), WORK_SETS_KEY);
  if (accelerateRide) await page.addInitScript(() => {
    const schedule = window.setTimeout.bind(window);
    Object.defineProperty(window, 'setTimeout', { value: (handler: TimerHandler, timeout?: number, ...args: unknown[]) =>
      schedule(handler, timeout === 20_000 ? 650 : timeout, ...args) });
  });
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  if (save) await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, JSON.stringify(save)] as const);
  await page.goto('./');
  await page.waitForFunction(() => (window.__iokun?.plaza()?.calls ?? 0) > 0, undefined, { timeout: 30000 });
  return errors;
}

export const debug = (page: Page) => page.evaluate(() => window.__iokun.plaza()!);
export const spoken = (page: Page) => page.evaluate(() => window.__iokun.spoken());
export const screen = (page: Page) => page.evaluate(() => window.__iokun.screen());

/** Click the 3D actor at index i (re-reading its position right before the click). */
export async function tapActor(page: Page, i: number) {
  const p = await page.evaluate((n) => window.__iokun.screenOf(n), i);
  if (!p) throw new Error(`no actor ${i}`);
  await page.mouse.click(p[0], p[1]);
  return p[2];
}

export async function hold(page: Page, selector: string, ms: number) {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`no ${selector}`);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}

/** Every element matching selector is fully on screen and at least `min` px. */
export async function expectBigAndVisible(page: Page, selector: string, min = 96) {
  const vp = page.viewportSize()!;
  const boxes = await page.locator(selector).evaluateAll((els) => els.map((e) => {
    const r = e.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height, id: (e as HTMLElement).dataset.testid ?? e.className };
  }));
  expect(boxes.length, selector).toBeGreaterThan(0);
  for (const b of boxes) {
    expect(b.w, `${b.id} width`).toBeGreaterThanOrEqual(min);
    expect(b.h, `${b.id} height`).toBeGreaterThanOrEqual(min);
    expect(b.x, `${b.id} left`).toBeGreaterThanOrEqual(0);
    expect(b.y, `${b.id} top`).toBeGreaterThanOrEqual(0);
    expect(b.x + b.w, `${b.id} right`).toBeLessThanOrEqual(vp.width + 0.5);
    expect(b.y + b.h, `${b.id} bottom`).toBeLessThanOrEqual(vp.height + 0.5);
  }
}

/** Keep clicking `selector` until `done` holds (the game ignores taps while it is talking). */
export async function tapUntil(page: Page, selector: string, done: () => Promise<boolean>, timeout = 30000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await done()) return;
    // tap the centre like a finger would (gently pulsing targets are never "stable" for locator.click)
    const box = await page.locator(selector).first().boundingBox().catch(() => null);
    if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(350);
  }
  expect(await done(), `tapUntil ${selector}`).toBe(true);
}

export const roundsLeft = (page: Page) => page.locator('[data-testid=round-tokens]').getAttribute('data-left', { timeout: 500 }).then((v) => Number(v ?? -1)).catch(() => -1);

export async function openParent(page: Page) {
  await hold(page, '[data-testid=parent-gate]', 2300);
  await expect(page.getByTestId('math-gate')).toBeVisible();
  const ans = await page.getByTestId('gate-q').getAttribute('data-answer');
  await page.locator(`[data-gate-opt="${ans}"]`).click();
  await expect(page.getByTestId('parent')).toBeVisible();
}

/** A decodable JPEG made in the page, with an EXIF/GPS segment spliced in. */
export async function jpegWithExif(page: Page): Promise<Buffer> {
  const bytes = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 800;
    c.height = 600;
    const x = c.getContext('2d')!;
    const g = x.createLinearGradient(0, 0, 800, 600);
    g.addColorStop(0, '#ffe3a3');
    g.addColorStop(1, '#ffb3c7');
    x.fillStyle = g;
    x.fillRect(0, 0, 800, 600);
    // a hand-drawn toy bear (stand-in for a family photo)
    x.fillStyle = '#b5713e';
    for (const [cx, cy, r] of [[400, 330, 170], [290, 190, 60], [510, 190, 60]]) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
    x.fillStyle = '#f6dfc2';
    x.beginPath(); x.ellipse(400, 390, 80, 60, 0, 0, 7); x.fill();
    x.fillStyle = '#3a2a1e';
    for (const cx of [340, 460]) { x.beginPath(); x.arc(cx, 300, 16, 0, 7); x.fill(); }
    x.beginPath(); x.ellipse(400, 365, 26, 18, 0, 0, 7); x.fill();
    const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.9));
    const src = new Uint8Array(await blob.arrayBuffer());
    const ascii = (s: string) => [...s].map((ch) => ch.charCodeAt(0));
    const payload = [...ascii('Exif'), 0, 0, ...ascii('MM'), 0, 42, 0, 0, 0, 8, ...ascii('GPSLatitude 35.6;GPSLongitude 139.7;Make TestPhone')];
    const app1 = [0xff, 0xe1, (payload.length + 2) >> 8, (payload.length + 2) & 255, ...payload];
    return [0xff, 0xd8, ...app1, ...src.slice(2)];
  });
  return Buffer.from(bytes);
}

/** Older screen tests drive the new delivery step with a shorter travel animation. */
export async function deliverCapsule(page: Page) {
  await expect(page.getByTestId('bread-basket')).toBeVisible();
  await page.getByTestId('go-train').click();
  await page.getByTestId('ride-load').click();
  await page.getByTestId('ride-depart').click();
  await page.getByTestId('ride-deliver').click();
  await page.getByTestId('delivery-capsule').click();
}

export async function returnFromForest(page: Page) {
  await expect(page.getByTestId('go-train')).toBeVisible();
  await page.getByTestId('go-train').click();
  await page.getByTestId('ride-depart').click();
  await page.getByTestId('ride-deliver').click();
  await expect(page.locator('.app')).toHaveAttribute('data-zone', 'plaza');
}
