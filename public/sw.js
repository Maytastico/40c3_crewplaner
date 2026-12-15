// Service worker: makes the app installable and keeps the last schedule/picks viewable offline.
const CACHE = 'fahrplan-picker-v20';
const SHELL = ['/', '/style.css', '/themes.css', '/app.js', '/vendor/vue.js', '/manifest.webmanifest', '/logo.svg', '/clippy/body.png', '/clippy/eye-l.png', '/clippy/eye-r.png', '/clippy/brow-l.png', '/clippy/brow-r.png',
  '/icons/logo-192.png', '/icons/logo-512.png', '/icons/favicon-32.png', '/favicon.svg', '/favicon.ico'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const networkFirst = async (req) => {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' }) || (req.mode === 'navigate' && await cache.match('/'));
    if (hit) return hit;
    throw new Error('offline');
  }
};
const cacheFirst = async (req) => {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
};

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname === '/api/stream' || url.pathname === '/api/image-proxy') return; // live / one-off: never cache
  // avatar URLs are versioned (?v=…) and theme assets never change → cache first
  if (/^\/api\/users\/[^/]+\/avatar$/.test(url.pathname) || url.pathname.startsWith('/themes/')) {
    e.respondWith(cacheFirst(req));
    return;
  }
  // everything else (app shell, schedule, votes, users): fresh when online, cached copy when offline
  e.respondWith(networkFirst(req));
});

// ---------- push notifications ----------
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch { d = { title: 'Fahrplan Picker', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Fahrplan Picker', {
    body: d.body || '',
    tag: d.tag,
    renotify: true,
    icon: '/icons/logo-192.png',
    badge: '/icons/badge-96.png',
    vibrate: [120, 60, 120],
    data: { url: d.url || '/', eventId: d.eventId || null },
  }));
});

// tapping the notification opens (or focuses) the app and shows the "next up" card
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const { url, eventId } = e.notification.data || {};
  e.waitUntil((async () => {
    if (url && new URL(url, location.origin).origin !== location.origin) { await self.clients.openWindow(url); return; } // e.g. media.ccc.de
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const win = wins.find((w) => new URL(w.url).origin === location.origin);
    if (win) {
      await win.focus();
      win.postMessage({ type: 'show-next', eventId, url });
    } else {
      await self.clients.openWindow(url || '/');
    }
  })());
});
