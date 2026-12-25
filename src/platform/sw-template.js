const CACHE = 'lance-a-hop-__VERSION__';
const FILES = __FILES__;
// A file is the same whoever asks for it. Without this some servers' copies are not found again.
const ANY = { ignoreSearch: true, ignoreVary: true };

// Straight from the server. The browser may hand out a page some minutes old, and that one asks for files that are gone
// after the next update: the game would then be bare words and never start.
const fresh = FILES.map((f) => new Request(f, { cache: 'reload' }));

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(fresh)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      // The one before is kept: a page opened before the update may still ask for its files.
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).slice(0, -1).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // Songs are asked for in pieces, which only the network can answer.
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(req, ANY);
      if (hit) return hit;
      if (req.mode === 'navigate') return c.match('./');
      return (await caches.match(req, ANY)) || fetch(req);
    }),
  );
});
