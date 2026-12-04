// Daylight service worker: keeps the app opening when you're offline.
const CACHE = 'daylight-v38';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
const EXTRA = [];     // county data is fetched when you are in that county, never ahead of time
const VENDOR = ['https://unpkg.com/leaflet@1.9.4/dist/leaflet.js', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(async (c) => {
    await c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })));      // straight from the server, never a ten-minute-old copy
    await Promise.all([...VENDOR, ...EXTRA].map((u) => c.add(u).catch(() => {})));   // best effort
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {     // only Daylight's own old caches: other sites may share this address
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('daylight-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
async function trim(c) {                       // county files are kept for offline use, but only the last few places you opened
  const keys = (await c.keys()).filter((r) => /\/data\/(dir|cal)\//.test(r.url));
  for (const r of keys.slice(0, Math.max(0, keys.length - 12))) await c.delete(r);
}
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  const ours = url.origin === location.origin, vendor = VENDOR.includes(e.request.url);
  if (e.request.method !== 'GET' || !(ours || vendor)) return;       // weather and map tiles go straight to the network
  if (ours && /\/version\.json$/.test(url.pathname)) return;        // the update check must always ask the server, and is never kept
  const home = new URL('./', self.location).pathname;
  const page = e.request.mode === 'navigate' && (url.pathname === home || url.pathname === home + 'index.html');      // the game and the county page are pages of their own, kept under their own addresses
  // newest first, saved copy when offline. Our own files are re-checked with the server so an update never arrives half old, half new
  const req = ours ? new Request(e.request.url, { cache: 'no-cache' }) : e.request;
  const key = page ? 'index.html' : e.request;                       // every way of opening the app is the same page
  const saved = () => caches.match(key, { ignoreSearch: !page }).then((r) => r || (page ? caches.match('index.html') : undefined));
  const net = () => fetch(req).then(async (r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(async (c) => { await c.put(key, copy); if (/\/data\/(dir|cal)\//.test(url.pathname)) trim(c); }); return r; }
    return (r.status >= 500 && await saved()) || r;                  // the server is having a bad moment: the saved copy is better than an error page
  });
  e.respondWith((async () => {
    const exact = await caches.match(key);
    if (!exact) return net().catch(async () => (await saved()) || Response.error());
    // A file with its version in its address is that version for good: the saved one is used, so a saved page never runs with a newer script.
    // (Not on a developer's own machine, where the files change without a new version.)
    if (ours && url.searchParams.has('v') && !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) return exact;
    // On a weak signal the newest copy can take a long time. If this file is already saved, open with it after three seconds;
    // the fresh one is still stored when it lands, for next time.
    return Promise.race([net().catch(() => exact), new Promise((done) => setTimeout(() => done(exact), 3000))]);
  })());
});
