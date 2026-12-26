// Legt alle App-Dateien auf dem Gerät ab, damit die App ohne Internet startet.
// Einträge laufen hier nicht durch: sie liegen im Speicher der Seite.
const CACHE = 'kalorientracker-v1';
const FILES = ['./', 'manifest.webmanifest', 'exceljs.min.js', 'icon-192.png', 'icon-512.png', 'barlow-400.woff2', 'barlow-500.woff2', 'barlow-600.woff2', 'barlow-700.woff2', 'barlow-semi-500.woff2', 'barlow-semi-600.woff2', 'barlow-semi-700.woff2'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('kalorientracker-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  // Sofort aus dem Speicher zeigen, im Hintergrund die neueste Fassung für den nächsten Start holen
  const fresh = caches.open(CACHE).then((c) => fetch(e.request.url, { cache: 'no-cache' }).then((r) => { if (r.ok) c.put(key, r.clone()); return r; }));
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.open(CACHE).then((c) => c.match(key)).then((hit) => hit || fresh));
});
