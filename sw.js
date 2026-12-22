// Service Worker for xiaoji — cache-first app shell, offline-ready,
// relative paths for GitHub Pages subpath (/xiaoji/).
// Version: 1.0.10
importScripts('./src/version.js');

const CACHE_NAME = `xiaoji-shell-v${self.XJ_VERSION || '1.0.0'}`;

const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon-180.png',
  './src/version.js',
  './src/themes.js',
  './src/main.js',
  './src/store.js',
  './src/money.js',
  './src/sync.js',
  './src/categories.js',
  './src/icons.js',
  './src/recurring.js',
  './src/budget.js',
  './src/importers.js',
  './src/exporters.js',
  './src/ui/confirm.js',
  './src/ui/add-sheet.js',
  './src/ui/home.js',
  './src/ui/bills.js',
  './src/ui/stats.js',
  './src/ui/settings.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          APP_SHELL.map((url) => cache.add(new Request(url, { cache: 'reload' })))
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('xiaoji-shell-') && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Always bypass cache for GitHub API sync calls
  if (url.hostname === 'api.github.com') return;

  // Only handle same-origin assets
  if (url.origin !== self.location.origin) return;

  // Bypass cache for explicit network update probes and cache-busted reloads
  if (req.cache === 'no-store' || url.searchParams.has('_u')) return;

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) {
        // Stale-while-revalidate for JS/CSS/HTML in background (bypass HTTP cache)
        fetch(req, { cache: 'no-cache' })
          .then((resp) => {
            if (resp && resp.ok && resp.type === 'basic') {
              caches.open(CACHE_NAME).then((c) => c.put(req, resp.clone()));
            }
          })
          .catch(() => {});
        return cached;
      }
      return fetch(req)
        .then((resp) => {
          if (resp && resp.ok && resp.type === 'basic') {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return resp;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});
