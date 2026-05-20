// DHKP Desa Karang Sengon — Service Worker
// Strategy: network-first halaman, cache-first assets statis
// Broadcast ke client saat ada versi baru (bukan saat instalasi pertama)

const CACHE_VERSION = 'dhkp-v__BUILD_HASH__';
const STATIC_CACHE  = `${CACHE_VERSION}-static`;
const PAGES_CACHE   = `${CACHE_VERSION}-pages`;

// Flag: apakah ini upgrade (sudah ada SW sebelumnya) atau instalasi pertama?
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
  isUpgrade = self.registration.active !== null;

  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then(cache => cache.addAll(STATIC_ASSETS))
      .catch(() => {
        // Jangan gagalkan install jika satu asset tidak bisa di-cache
        // (misal offline saat install pertama)
      })
  );
  // skipWaiting segera — tidak menunggu tab lama ditutup
  self.skipWaiting();
});

// ── Activate: hapus cache lama + claim clients ──
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(key => key !== STATIC_CACHE && key !== PAGES_CACHE)
            .map(key => caches.delete(key))
        )
      )
      // clients.claim() segera agar SW baru langsung mengontrol semua tab
      // tanpa perlu user refresh manual
      .then(() => self.clients.claim())
  );

  // Broadcast ke semua tab HANYA saat upgrade, bukan instalasi pertama
  if (isUpgrade) {
    self.clients.matchAll({ type: 'window' }).then(clients => {
      clients.forEach(client => {
        client.postMessage({ type: 'SW_UPDATED', version: CACHE_VERSION });
      });
    });
  }
});

// ── Fetch: network-first untuk halaman, cache-first untuk static ──
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Abaikan non-GET
  if (request.method !== 'GET') return;

  // Abaikan request ke luar origin (Firestore, Firebase Auth, Google Fonts, dll.)
  // SW tidak boleh mengintervensi request eksternal
  if (url.origin !== self.location.origin) return;

  // Abaikan Next.js internals: RSC payload, HMR, webpack, dll.
  if (
    url.pathname.startsWith('/_next/webpack-hmr') ||
    url.pathname.startsWith('/_next/data/') ||
    url.searchParams.has('_rsc') ||
    url.pathname.includes('__nextjs')
  ) return;

  // Static assets → cache-first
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
          }).catch(() => cached || new Response('', { status: 503 }));
        })
      )
    );
    return;
  }

  // Halaman HTML → network-first, fallback ke cache lalu /offline
  // PENTING: hanya fallback ke /offline jika benar-benar tidak ada koneksi
  // Jangan redirect ke /offline untuk error 4xx/5xx dari server
  event.respondWith(
    fetch(request)
      .then(response => {
        // Simpan ke cache hanya jika response valid (bukan error)
        if (response.ok && response.status < 400) {
          caches.open(PAGES_CACHE)
            .then(cache => cache.put(request, response.clone()))
            .catch(() => {});
        }
        return response;
      })
      .catch(async () => {
        // fetch() throw = benar-benar tidak ada jaringan (TypeError: Failed to fetch)
        const cached = await caches.match(request);
        if (cached) return cached;

        // Fallback ke /offline hanya untuk navigasi HTML
        const acceptHeader = request.headers.get('Accept') || '';
        if (acceptHeader.includes('text/html')) {
          const offlinePage = await caches.match('/offline');
          if (offlinePage) return offlinePage;
        }

        return new Response('Tidak ada koneksi internet.', {
          status: 503,
          statusText: 'Service Unavailable',
          headers: { 'Content-Type': 'text/plain' },
        });
      })
  );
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
