import { NextRequest, NextResponse } from 'next/server';

/**
 * proxy.ts  (Next.js 16+ mengganti konvensi "middleware.ts" → "proxy.ts")
 * Pengalih tampilan untuk DHKP Desa Karang Sengon — BUKAN pengaman.
 *
 * Cookie "dhkp_session" hanya penanda agar pengunjung baru diarahkan ke halaman
 * masuk. Isinya tidak diverifikasi dan bisa dibuat siapa saja. Halaman tidak
 * memuat data apa pun tanpa login Firebase; keamanan data sepenuhnya ada di
 * Firestore Security Rules (UID allowlist).
 */

const PUBLIC_PATHS = ['/login', '/offline', '/api/'];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Lewatkan path publik, asset statis, API routes
  if (
    PUBLIC_PATHS.some((p) => pathname.startsWith(p)) ||
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/icons/') ||
    pathname === '/manifest.json' ||
    pathname === '/sw.js' ||
    pathname === '/favicon-32x32.png' ||
    pathname === '/apple-touch-icon.png' ||
    pathname === '/favicon.ico'
  ) {
    return NextResponse.next();
  }

  // Root: biarkan app/page.tsx yang handle redirect
  if (pathname === '/') {
    return NextResponse.next();
  }

  // Cek cookie sesi
  const session = request.cookies.get('dhkp_session');
  if (!session?.value) {
    const loginUrl = new URL('/login', request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
