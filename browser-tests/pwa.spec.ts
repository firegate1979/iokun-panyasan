import { expect, test } from '@playwright/test';
import { VOICE_CACHE, voicePacks } from '../src/audio/packs';
import { boot, seed } from './helpers';

test('core precache and additional voice cache support an offline word round', async ({ page }, info) => {
  test.skip(info.project.name !== 'portrait-390x844', 'one device is enough for service worker storage');
  await boot(page, seed(s => ({ ...s, settings: { ...s.settings, voice: false, music: false } })));
  await page.evaluate(async () => {
    const sw = await navigator.serviceWorker.ready;
    (navigator.serviceWorker.controller ?? sw.active)!.postMessage({ type: 'IO_VOICE_PACK', pack: 'forest' });
  });
  const forest = voicePacks.forest.map(name => `${name}.mp3`);
  await expect.poll(() => page.evaluate(async ({ name, files }) => {
    const cache = await caches.open(name);
    const keys = new Set((await cache.keys()).map(req => new URL(req.url).pathname.split('/').at(-1)));
    return files.every(file => keys.has(file));
  }, { name: VOICE_CACHE, files: forest })).toBe(true);

  const core = voicePacks.core[0];
  const layers = await page.evaluate(async ({ runtime, core, extra }) => {
    const names = await caches.keys();
    const precache = names.find(name => name.startsWith('workbox-precache'));
    if (!precache) return null;
    const cached = await (await caches.open(precache)).keys();
    const hasFile = (name: string) => cached.some(req => new URL(req.url).pathname.endsWith(name));
    const extraCache = await caches.open(runtime);
    return {
      precachedCore: hasFile(`${core}.mp3`), precachedExtra: hasFile(extra),
      runtimeExtra: !!await extraCache.match(new URL(`voices/${extra}`, location.href)),
    };
  }, { runtime: VOICE_CACHE, core, extra: forest[0] });
  expect(layers).toEqual({ precachedCore: true, precachedExtra: false, runtimeExtra: true });

  await page.context().setOffline(true);
  await page.reload();
  await expect(page.getByTestId('go-word')).toBeVisible();
  await page.getByTestId('go-word').click();
  await expect(page.locator('.card[data-target]')).toBeVisible();
  expect(await page.locator('.card').count()).toBeGreaterThan(1);
});
