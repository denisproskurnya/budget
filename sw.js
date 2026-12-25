/* Бюджет · Service Worker: оболонка застосунку без мережі. Дані таблиці сюди не потрапляють. */
const VERSION = 'budget-1.16.1';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'ops.js', 'goals.js', 'home.js', 'stat.js', 'manifest.webmanifest',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/leather.webp', 'icons/leather-dark.webp', 'icons/wallet-back.webp', 'icons/wallet-front.webp', 'vendor/jsqr.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // API Google — повз кеш
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('index.html').then(r => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)));
});
