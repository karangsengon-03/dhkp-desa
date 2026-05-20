import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { ToastProvider } from '@/components/ui/Toast';
import { UpdateBanner } from '@/components/ui/UpdateBanner';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/next';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-plus-jakarta',
});

export const metadata: Metadata = {
  title: 'DHKP Desa Karang Sengon',
  description: 'Daftar Himpunan Ketetapan Pajak & Pembayaran Desa Karang Sengon',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'DHKP Desa Karang Sengon',
  },
};

export const viewport: Viewport = {
  themeColor: '#1E3A5F',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={plusJakartaSans.variable}>
      <head>
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        {/* Anti-FOUC: baca tema dari localStorage, fallback ke prefers-color-scheme untuk first visit.
            Script ini WAJIB inline di <head> agar dieksekusi sebelum React hydrate dan
            sebelum browser paint pertama — sehingga tidak ada flash of unstyled content. */}
        <script
          dangerouslySetInnerHTML={{
            __html: [
              'try{',
              // Baca tema yang tersimpan
              "var t=localStorage.getItem('dhkp_theme');",
              // Jika belum pernah set, gunakan preferensi sistem (prefers-color-scheme)
              "if(!t&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches)t='dark';",
              // Terapkan ke <html> agar CSS [data-theme='dark'] aktif sebelum paint
              "if(t==='dark')document.documentElement.setAttribute('data-theme','dark');",
              '}catch(e){}'
            ].join('')
          }}
        />
        {/* Register service worker */}
        <script
          dangerouslySetInnerHTML={{
            __html: `if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){});})}`,
          }}
        />
      </head>
      <body className={plusJakartaSans.className}>
        <ToastProvider>
          <UpdateBanner />
          {children}
        </ToastProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
