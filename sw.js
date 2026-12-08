const VERSION = "e2cdf6c0c0aa0f88";
const FILES = ["icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","index.html","manifest.webmanifest"];
const ROOT = new URL(self.registration.scope);
const ENTRY = new URL('index.html', ROOT).href;
const URLS = new Set(FILES.map(file => new URL(file, ROOT).href));
const CACHE_PREFIX = 'yaya:' + ROOT.pathname + ':';
const CACHE = CACHE_PREFIX + VERSION;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const urls = [...URLS];
    try {
      for (let offset = 0; offset < urls.length; offset += 8) {
        const requests = urls.slice(offset, offset + 8).map(url => new Request(url, {cache: 'reload'}));
        await cache.addAll(requests);
      }
    } catch (error) {
      await caches.delete(CACHE);
      throw error;
    }
  })());
});

// Let an open demonstration finish on its current version before switching.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== ROOT.origin) return;
  url.search = '';
  const key = event.request.mode === 'navigate' && url.href === ROOT.href ? ENTRY : url.href;
  if (!URLS.has(key)) return;
  event.respondWith((async () => {
    const entry = await caches.match(key, {cacheName: CACHE});
    return entry || fetch(event.request);
  })());
});

self.addEventListener('message', event => {
  const port = event.ports[0];
  if (event.data?.type !== 'YAYA_OFFLINE_STATUS' || !port) return;
  event.waitUntil((async () => {
    let ready = false;
    try {
      const cache = await caches.open(CACHE);
      const entries = new Set((await cache.keys()).map(request => request.url));
      ready = [...URLS].every(url => entries.has(url));
    } catch {
      // The browser may deny access to its offline storage.
    }
    port.postMessage({type: 'YAYA_OFFLINE_STATUS', ready, version: VERSION});
  })());
});
