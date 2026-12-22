// Minimal PWA Service Worker for MESA (safe for Vite HMR, mobile navigations, and Firestore realtime sync)
const CACHE_NAME = 'mesa-pwa-shell-v4';
const APP_SHELL_ASSETS = [
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_ASSETS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Skip cross-origin (Firestore/Firebase/CDN), version check, API routes, and Vite dev endpoints
  if (
    url.origin !== self.location.origin ||
    url.pathname === '/version.json' ||
    url.pathname === '/aggiorna.html' ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.includes('node_modules')
  ) {
    return;
  }

  // IMPORTANT: pass url string (never Request with mode === 'navigate') when overriding cache: 'no-store'
  if (request.mode === 'navigate' || url.pathname === '/' || url.pathname === '/index.html') {
    event.respondWith(
      fetch(request.url, { cache: 'no-store', credentials: 'same-origin' }).catch(() =>
        caches.match(request)
      )
    );
    return;
  }

  // Network-first passthrough with lightweight shell fallback when offline
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});
