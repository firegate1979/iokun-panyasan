/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';
import { VOICE_CACHE, voicePacks } from './audio/packs';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<{url: string; revision: string | null}> };

const urlFor = (file: string) => new URL(`voices/${file}.mp3`, self.registration.scope).href;
const clipUrls = new Set(Object.values(voicePacks).flatMap(files => files.map(urlFor)));
const core = new Set(voicePacks.core.map(urlFor));
const strategy = new CacheFirst({ cacheName: VOICE_CACHE });

self.addEventListener('install', event => {
  // Move matching hashed clips from the old all-voice precache before activation cleans it.
  event.waitUntil((async () => {
    const runtime = await caches.open(VOICE_CACHE);
    for (const name of await caches.keys()) {
      if (!name.startsWith('workbox-precache-') || !name.endsWith(self.registration.scope)) continue;
      const cache = await caches.open(name);
      for (const request of await cache.keys()) {
        const url = new URL(request.url);
        url.search = '';
        if (core.has(url.href) || !clipUrls.has(url.href) || await runtime.match(url.href)) continue;
        const response = await cache.match(request);
        if (response?.ok) await runtime.put(url.href, response);
      }
    }
  })().catch(() => {}));
});

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));
registerRoute(({ url }) => clipUrls.has(url.href), strategy);
clientsClaim();
// v2.1 uses Workbox's auto-update registration, which waits for activation.
// Let that installed version migrate even while its tab stays open.
void self.skipWaiting();

let running: Promise<void> | undefined;
const queued = new Set<string>();
function enqueue(pack: string) {
  if (pack === 'all') Object.keys(voicePacks).filter(id => id !== 'core').forEach(id => queued.add(id));
  else if (Object.hasOwn(voicePacks, pack) && pack !== 'core') {
    const rest = [...queued].filter(id => id !== pack);
    queued.clear();
    queued.add(pack);
    rest.forEach(id => queued.add(id));
  }
  running ??= (async () => {
    const cache = await caches.open(VOICE_CACHE);
    while (queued.size) {
      const id = queued.values().next().value!;
      queued.delete(id);
      const urls = voicePacks[id].map(urlFor);
      for (let i = 0; i < urls.length; i += 4) {
        await Promise.allSettled(urls.slice(i, i + 4).map(async url => {
          if (await cache.match(url)) return;
          const res = await fetch(url);
          if (res.ok) await cache.put(url, res);
        }));
      }
    }
  })().finally(() => { running = undefined; });
  return running;
}

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
  if (event.data?.type === 'IO_VOICE_PACK' && typeof event.data.pack === 'string') event.waitUntil(enqueue(event.data.pack));
});
