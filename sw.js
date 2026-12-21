const CACHE = 'c5-parking-pwa-v11';
const SW_VERSION = 'v53';
const BASE = self.registration.scope;
const INDEX = new URL('index.html', BASE).href;
const SHELL = [BASE, INDEX, new URL('manifest.webmanifest', BASE).href, new URL('icon.svg', BASE).href];
// v53: расширена дальность предварительной отрисовки повторяющегося города и сдвинуты объекты от дороги.

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  // Network-first for every same-origin resource: installed app must not
  // keep serving an older cached game after a deployment.
  event.respondWith(
    fetch(request).then(response => {
      if (response && response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)));
      }
      return response;
    }).catch(async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      if (request.mode === 'navigate') return caches.match(INDEX);
      return Response.error();
    })
  );
});
