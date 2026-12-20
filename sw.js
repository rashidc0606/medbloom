const CACHE = 'medbloom-shell-v12';
const ASSETS = [
  '/',
  '/index.html',
  '/styles.css',
  '/app.js',
  '/logo.jpg',
  '/manifest.json',
  '/icons/favicon-32.png',
  '/icons/apple-touch-180.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(ASSETS.map(async (url) => {
      try {
        const res = await fetch(new Request(url, { cache: 'no-store' }));
        if (res && res.ok && res.type === 'basic') {
          await cache.put(url, res);
        }
      } catch (err) {
        // A missing optional asset should not block the app shell.
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

function isFreshFirstRequest(req, url) {
  if (req.mode === 'navigate') return true;
  return /\.(html|js|css|json)$/i.test(url.pathname) || url.pathname === '/';
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  event.respondWith(isFreshFirstRequest(req, url) ? networkFirst(req, true) : networkFirst(req, false));
});

async function networkFirst(req, bypassHttpCache) {
  const cache = await caches.open(CACHE);
  try {
    const fresh = bypassHttpCache
      ? await fetch(req, { cache: 'no-store' })
      : await fetch(req);
    if (fresh && fresh.ok && fresh.type === 'basic') cache.put(req, fresh.clone());
    return fresh;
  } catch (err) {
    const cached = await cache.match(req);
    if (cached) return cached;
    if (req.mode === 'navigate') {
      const home = await cache.match('/index.html');
      if (home) return home;
    }
    throw err;
  }
}
