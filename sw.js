// Offline support: the app works in a gym with no signal once it has been opened once.
// Bump VERSION whenever any app file changes so phones pick up the new version.
const VERSION = 'yea-v4';
const SHELL = [
  './', 'index.html', 'css/style.css', 'js/app.js',
  'programmes/exercises.js', 'programmes/yea.js', 'manifest.webmanifest', 'icons/icon-180.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== 'img').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Exercise pictures: cache first, they never change.
  if (url.hostname === 'raw.githubusercontent.com') {
    e.respondWith(caches.open('img').then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }))));
    return;
  }
  if (url.origin !== location.origin) return;
  // App files: network first so updates show up, cache when offline.
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
