const CACHE = 'vault-v2';
const FILES = [
  '/',
  '/vault.html',
  '/manifest.json',
  '/index.html',
  '/survival.html',
  '/city.html'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.map(k => { if (k !== CACHE) return caches.delete(k); }))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      const cache = caches.open(CACHE);
      cache.then(c => c.put(e.request, res.clone()));
      return res;
    }).catch(() => caches.match('/vault.html')))
  );
});
