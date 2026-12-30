import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import { fakeCloud } from '../src/cloud/fakeServer';
import { boot, deliverCapsule, openParent, returnFromForest, roundsLeft, screen, seed, tapUntil } from './helpers';

// Two iPads (separate browser contexts = separate storage) against one family
// cloud. The Worker is an in-memory fake routed at the real public origin, so
// the production CSP (connect-src) is exercised as built.
const ORIGIN = 'https://mojikazu-family-woff.kichijoji-osaki-clinic.workers.dev';
const SHOTS = process.env.CLOUD_SHOTS_DIR;
const unlimited = () => seed((s) => ({ ...s, settings: { ...s.settings, timeLimit: 0 } }));

async function ipad(browser: Browser, cloud: ReturnType<typeof fakeCloud>, baseURL: string) {
  const ctx = await browser.newContext({ ...devices['iPad Mini landscape'], viewport: { width: 1024, height: 768 }, baseURL });
  await ctx.route(ORIGIN + '/**', async (route) => {
    const req = route.request();
    const cors = { 'access-control-allow-origin': new URL(baseURL).origin, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (req.method() === 'GET') return route.fulfill({ status: 200, contentType: 'text/html', body: '<p>LINE WORKS (test)</p>' });
    try {
      const res = await cloud.fetch(req.url(), { method: 'POST', headers: req.headers(), body: req.postData() ?? '' });
      return route.fulfill({ status: res.status, headers: { ...cors, 'content-type': 'application/json' }, body: await res.text() });
    } catch {
      return route.abort('internetdisconnected');
    }
  });
  const page = await ctx.newPage();
  return { ctx, page };
}
async function login(page: Page, cloud: ReturnType<typeof fakeCloud>) {
  await openParent(page);
  await page.getByTestId('parent-tab-settings').click();
  const panel = page.getByTestId('cloud-panel');
  await expect(panel).toHaveAttribute('data-cloud-status', 'none');
  await expect(page.getByTestId('cloud-login')).toHaveText(/LINE WORKS で家族クラウドにログイン/);
  const popup = page.context().waitForEvent('page');
  await page.getByTestId('cloud-login').click();
  await (await popup).close();
  await expect(panel).toHaveAttribute('data-cloud-status', 'pending');
  await expect(page.getByTestId('cloud-code')).toHaveText(/^\w{4}-\w{4}$/);
  cloud.approveAll();                                   // the parent taps 「この端末をログインする」
  await page.getByTestId('cloud-check').click();
  await expect(panel).toHaveAttribute('data-cloud-status', 'active');
}
async function playWord(page: Page) {
  await expect(page.getByTestId('go-word')).toBeEnabled();
  await page.getByTestId('go-word').click();
  await expect(page.getByTestId('game-word')).toBeVisible();
  for (let r = 4; r >= 1; r--) {
    await tapUntil(page, '.card[data-target]', async () => (await roundsLeft(page)) < r || (await screen(page)) !== 'word');
  }
  await deliverCapsule(page);
  await expect(page.getByTestId('gacha')).toBeVisible();
  await tapUntil(page, '[data-testid=gacha-handle]', async () => page.getByTestId('gacha-capsule').isVisible());
  await tapUntil(page, '[data-testid=gacha-capsule]', async () => (await screen(page)) === 'plaza');
  await returnFromForest(page);
}
const save = (page: Page) => page.evaluate(() => window.__iokun.save());
const resume = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
const cloudDoc = (cloud: ReturnType<typeof fakeCloud>) => cloud.slots.get('io')?.doc as { opened: number } | undefined;

test('2 iPads: いお continues on another iPad, and offline play on both converges', async ({ browser, baseURL }, ti) => {
  test.skip(ti.project.name !== 'landscape-1024x768', 'one iPad layout is enough for the hand-off');
  test.setTimeout(300000);
  const cloud = fakeCloud(ORIGIN);
  const A = await ipad(browser, cloud, baseURL!);
  const B = await ipad(browser, cloud, baseURL!);
  await boot(A.page, unlimited());
  await login(A.page, cloud);
  if (SHOTS) await A.page.getByTestId('cloud-panel').screenshot({ path: `${SHOTS}/io-panel.png` });
  await A.page.getByTestId('parent-close').click();

  // iPad A: one ことば session + capsule → pushed to the cloud
  await playWord(A.page);
  await expect.poll(() => cloudDoc(cloud)?.opened ?? 0, { timeout: 15000 }).toBe(1);
  const pushed = cloud.pushes.map((p) => p.bytes).join('\n');
  expect(pushed).not.toMatch(/image\/|base64|nickname|"volume"|"voice"|"music"/);

  // iPad B (fresh, same child): logging in pulls A's progress before play
  await boot(B.page, unlimited());
  expect((await save(B.page)).opened).toBe(0);
  await login(B.page, cloud);
  await expect.poll(async () => (await save(B.page)).opened, { timeout: 15000 }).toBe(1);
  expect((await save(B.page)).today.rounds?.word).toBe(4);
  await B.page.getByTestId('parent-close').click();

  // reopening the app on B shows the short cloud loading and keeps the progress
  await B.page.reload();
  await expect(B.page.getByTestId('cloud-loading')).toBeVisible();
  await expect(B.page.getByTestId('cloud-loading')).toHaveAttribute('aria-label', /つづきを よみこみちゅう/);
  await expect(B.page.getByTestId('cloud-loading')).toHaveCount(0, { timeout: 5000 });
  await B.page.waitForFunction(() => (window.__iokun?.plaza()?.calls ?? 0) > 0);
  expect((await save(B.page)).opened).toBe(1);

  // B plays, A comes back to the app (pageshow) and continues from B
  await playWord(B.page);
  await expect.poll(() => cloudDoc(cloud)?.opened ?? 0, { timeout: 15000 }).toBe(2);
  await resume(A.page);
  await expect.poll(async () => (await save(A.page)).opened, { timeout: 15000 }).toBe(2);
  expect((await save(A.page)).today.sessions).toBe(2);

  // both iPads play offline, then reconnect: nothing lost, nothing counted twice
  cloud.setMode('offline');
  await playWord(A.page);
  await playWord(B.page);
  expect((await save(A.page)).opened).toBe(3);
  expect((await save(B.page)).opened).toBe(3);
  cloud.setMode('v2');
  for (const p of [A.page, B.page, A.page]) {
    await resume(p);
    await p.waitForTimeout(800);
  }
  for (const p of [A.page, B.page]) {
    await expect.poll(async () => (await save(p)).opened, { timeout: 15000 }).toBe(4);
    const s = await save(p);
    expect(s.today.sessions).toBe(4);
    expect(s.today.rounds?.word).toBe(16);
    expect(s.today.prizes).toBe(4);
  }
  expect(cloudDoc(cloud)?.opened).toBe(4);
  await A.ctx.close();
  await B.ctx.close();
});
