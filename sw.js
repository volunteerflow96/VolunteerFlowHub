/*
 * VolunteerFlow offline helper (service worker).
 * - Pages and files from this site: try the network first (so updates show up
 *   right away), and fall back to the saved copy when offline.
 * - Calls to the Apps Script backend are never touched or saved: check-ins,
 *   sign-ups and passcodes always go straight to the server.
 * Bump VERSION when you want every installed copy to drop its old files.
 */
const VERSION = 'vf-2.4';
const SHELL = ['/', '/start/', '/e/', '/station/', '/organizer/', '/privacy/', '/offline.html',
  '/assets/vf.css', '/assets/vf.js', '/assets/demo.js', '/config.js',
  '/fonts/bricolage-grotesque-wght.woff2', '/fonts/ibm-plex-mono-600.woff2',
  '/icons/icon-192.png', '/icons/station-192.png', '/manifest.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;                 // POSTs to the backend: leave alone
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;  // other sites (Apps Script, cdnjs): leave alone
  if (url.pathname.indexOf('/media/') === 0) return; // videos stream straight from the server, never saved
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const res = await fetch(req);
      if (res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    } catch (err) {
      // Offline: same page without the ?e=... part, then the offline page.
      const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
      if (hit) return hit;
      if (req.mode === 'navigate') return (await cache.match('/offline.html')) || Response.error();
      return Response.error();
    }
  })());
});
