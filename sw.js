// Bump CACHE whenever any app file changes so installed copies update.
const CACHE = 'budget-v2';
const SHELL = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest',
  'src/app.js', 'src/ar.js', 'src/search.js', 'src/backup.js', 'src/ui/backup.js', 'src/budget.js', 'src/compare.js', 'src/money.js', 'src/model.js', 'src/period.js', 'src/summary.js', 'src/storage.js',
  'src/ui/dom.js', 'src/ui/add.js', 'src/ui/summary.js', 'src/ui/history.js', 'src/ui/settings.js', 'src/ui/period-nav.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
