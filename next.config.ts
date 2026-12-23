import type { NextConfig } from 'next';
import packageJson from './package.json';

// BUILD_HASH di-inject via scripts/inject-sw-hash.mjs (prebuild)
// Versi aplikasi dibaca dari package.json satu kali di sini (build-time,
// konteks Node.js — bukan bundle ke client) lalu di-expose lewat `env`
// sebagai NEXT_PUBLIC_APP_VERSION. Ini SATU-SATUNYA sumber kebenaran versi
// aplikasi: package.json → next.config.ts → seluruh UI. Mengubah versi
// cukup di package.json, tidak perlu diubah manual di tempat lain.

// ── Security Headers — standar wajib apps pemerintahan ──────────────────────
// X-Frame-Options       : cegah clickjacking (embed di iframe situs lain)
// X-Content-Type-Options: cegah MIME sniffing
// Referrer-Policy       : batasi informasi referrer ke origin saja
// Permissions-Policy    : nonaktifkan fitur browser yang tidak dipakai
// Strict-Transport-Security: paksa HTTPS
// Content-Security-Policy: whitelist sumber resource yang diizinkan
const isDev = process.env.NODE_ENV === 'development';

const securityHeaders = [
  { key: 'X-Frame-Options',           value: 'DENY' },
  { key: 'X-Content-Type-Options',    value: 'nosniff' },
  { key: 'Referrer-Policy',           value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy',        value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  {
    key: 'Content-Security-Policy',
    // CSP disesuaikan untuk Firebase Auth + Firestore + Vercel Analytics
    // 'unsafe-eval'   : hanya untuk Next.js dev mode; tidak dikirim di produksi
    // 'unsafe-inline' : skrip inline Next.js dan tema (nonce memaksa semua halaman
    //                   dirender dinamis, sehingga PWA offline tidak jalan)
    // va.vercel-scripts.com: wajib di script-src agar Vercel Analytics & Speed Insights berfungsi
    value: [
      "default-src 'self'",
      `script-src 'self' ${isDev ? "'unsafe-eval' " : ''}'unsafe-inline' https://apis.google.com https://www.gstatic.com https://va.vercel-scripts.com`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      // cleardot.gif: uji koneksi milik Firestore SDK
      "img-src 'self' blob: data: https://firebasestorage.googleapis.com https://www.google.com/images/cleardot.gif",
      "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://vitals.vercel-insights.com https://va.vercel-scripts.com",
      "frame-src 'self' https://accounts.google.com",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join('; '),
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  turbopack: {},

  env: {
    NEXT_PUBLIC_APP_VERSION: packageJson.version,
  },

  async headers() {
    return [
      // Security headers untuk semua route
      {
        source:  '/(.*)',
        headers: securityHeaders,
      },
      // Service worker — selalu fresh, tidak boleh di-cache
      {
        source:  '/sw.js',
        headers: [
          { key: 'Cache-Control',          value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
      // Manifest — fresh tiap request
      {
        source:  '/manifest.json',
        headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }],
      },
      // Static assets — cache 1 tahun (immutable karena nama file berisi hash)
      {
        source:  '/icons/(.*)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source:  '/apple-touch-icon.png',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source:  '/favicon-32x32.png',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
  // Catatan: 'typescript' dan 'eslint' dihapus dari NextConfig di Next.js 16.
  // Konfigurasi ESLint via eslint.config.mjs, TypeScript via tsconfig.json.
};

export default nextConfig;
