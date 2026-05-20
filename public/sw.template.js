// DHKP Desa Karang Sengon — Service Worker
// Strategy: network-first halaman, cache-first assets statis
// Broadcast ke client saat ada versi baru (bukan saat instalasi pertama)

const CACHE_VERSION = 'dhkp-v__BUILD_HASH__';
const STATIC_CACHE  = `${CACHE_VERSION}-static`;
const PAGES_CACHE   = `${CACHE_VERSION}-pages`;

// Flag: apakah ini upgrade (sudah ada SW sebelumnya) atau instalasi pertama?
// Set di 'install' event ketika self.registration.active masih berisi SW lama.
let isUpgrade = false;

const STATIC_ASSETS = [
  '/offline',
  '/manifest.json',
  '/favicon-32x32.png',
  '/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

// ── Install: pre-cache static assets ──
self.addEventListener('install', (event) => {
  // Jika sudah ada SW aktif sebelumnya, ini adalah upgrade — bukan instalasi pertama
  isUpgrade = self.registration.active !== null;

  event.waitUntil(
    caches.open(STATIC_CACHE).then(cache => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

// ── Activate: hapus cache lama + claim clients ──
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== STATIC_CACHE && key !== PAGES_CACHE)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );

  // Broadcast ke semua tab HANYA saat upgrade, bukan instalasi pertama.
  // Jika broadcast di instalasi pertama, UpdateBanner muncul padahal tidak ada update.
  if (isUpgrade) {
    self.clients.matchAll({ type: 'window' }).then(clients => {
      clients.forEach(client => {
        client.postMessage({ type: 'SW_UPDATED', version: CACHE_VERSION });
      });
    });
  }
});

// ── Fetch ──
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Abaikan non-GET dan request luar origin
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // API Firestore — selalu network, jangan di-cache
  if (url.hostname.includes('firestore') || url.hostname.includes('firebase')) return;

  // Static assets (_next/static, icons, manifest) → cache-first
  if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.json' ||
    url.pathname === '/favicon-32x32.png' ||
    url.pathname === '/apple-touch-icon.png'
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(cache =>
        cache.match(request).then(cached => {
          if (cached) return cached;
          return fetch(request).then(response => {
            if (response.ok) cache.put(request, response.clone());
            return response;
          });
        })
      )
    );
    return;
  }

  // Halaman → network-first, fallback ke cache lalu /offline
  event.respondWith(
    fetch(request)
      .then(response => {
        if (response.ok) {
          caches.open(PAGES_CACHE).then(cache => cache.put(request, response.clone()));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        // Fallback ke halaman offline untuk navigasi HTML
        if (request.headers.get('Accept')?.includes('text/html')) {
          const offlineCached = await caches.match('/offline');
          if (offlineCached) return offlineCached;
        }
        return new Response('Tidak ada koneksi internet.', { status: 503, statusText: 'Offline' });
      })
  );
});
