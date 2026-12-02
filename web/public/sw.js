// Offline support.
// Pages: network first so a new version arrives, saved copy offline.
// Word lists (.json): the saved copy at once, refreshed in the background, so the app opens
// without waiting for ~3 MB of data; the refreshed copy is used from the next launch.
// Scripts, styles and icons: saved copy first (their names change with each build).
const CACHE = 'korean-vocab-v3';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) =>
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  ),
);

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate' || req.url.endsWith('.webmanifest')) event.respondWith(fromNetwork(req));
  else if (new URL(req.url).pathname.endsWith('.json')) event.respondWith(staleWhileRevalidate(req, event));
  else event.respondWith(fromCache(req));
});

async function fromNetwork(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    const hit = (await cache.match(req, { ignoreSearch: true, ignoreVary: true })) || (req.mode === 'navigate' && (await cache.match("./", { ignoreSearch: true, ignoreVary: true })));
    return hit || Response.error();
  }
}

async function staleWhileRevalidate(req, event) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, { ignoreSearch: true, ignoreVary: true });
  const refresh = fetch(req)
    .then((res) => {
      if (res.ok) return cache.put(req, res.clone()).then(() => res);
      return res;
    })
    .catch(() => undefined);
  if (hit) {
    event.waitUntil(refresh);
    return hit;
  }
  return (await refresh) || Response.error();
}

async function fromCache(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}
