// Service Worker Hybrid Offline-Online e-Rapor Kurikulum Merdeka 2025.1
// Mendukung precaching app shell, caching aset statis, Google Fonts, dan navigasi offline penuh.

const CACHE_VERSION = 'erapor-km-2025-1-v1';
const FONT_CACHE = 'erapor-google-fonts-v1';

// Daftar aset build produksi diisi otomatis oleh vite.config.ts saat build
const BUILD_ASSETS = /*__PRECACHE_ASSETS__*/ [];

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
  ...BUILD_ASSETS,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) =>
        Promise.allSettled(
          Array.from(new Set(PRECACHE_URLS)).map((url) =>
            cache.add(new Request(url, { cache: 'reload' }))
          )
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
            .filter((key) => key !== CACHE_VERSION && key !== FONT_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // 1. Google Fonts: CacheFirst
  if (
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com'
  ) {
    event.respondWith(
      caches.open(FONT_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request)
            .then((response) => {
              if (response && (response.status === 200 || response.type === 'opaque')) {
                cache.put(request, response.clone());
              }
              return response;
            })
            .catch(() => cached || Response.error());
        })
      )
    );
    return;
  }

  // Hanya tangani request same-origin
  if (url.origin !== self.location.origin) return;

  // Abaikan endpoint HMR atau kontrol internal dev
  if (url.pathname.startsWith('/@') || url.pathname.includes('__aistudio')) return;

  // 2. Halaman utama & navigasi: Stale-While-Revalidate agar tampil instan saat Offline maupun Online
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE_VERSION).then((cache) =>
        cache.match('/index.html').then((cachedPage) => {
          const networkRevalidate = fetch(request)
            .then((response) => {
              if (response && response.status === 200) {
                cache.put('/index.html', response.clone());
              }
              return response;
            })
            .catch(
              () =>
                cachedPage ||
                caches.match('/').then(
                  (rootCached) =>
                    rootCached ||
                    new Response(
                      '<!doctype html><html lang="id"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>e-Rapor KM — Mode Offline</title></head><body style="font-family:sans-serif;padding:24px;background:#0f172a;color:#f1f5f9"><h3>Mode Offline e-Rapor Kurikulum Merdeka</h3><p>Buka aplikasi sekali saat terhubung internet agar seluruh aset tersimpan di cache lokal perangkat.</p></body></html>',
                      { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
                    )
                )
            );

          return cachedPage || networkRevalidate;
        })
      )
    );
    return;
  }

  // 3. Aset statis JS/CSS/gambar/ikon: Stale-While-Revalidate agar tetap jalan penuh tanpa sinyal
  event.respondWith(
    caches.open(CACHE_VERSION).then((cache) =>
      cache.match(request).then((cached) => {
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.status === 200) {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => cached);

        return cached || networkPromise;
      })
    )
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
