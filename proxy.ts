import { NextRequest, NextResponse } from 'next/server';

/**
 * proxy.ts  (Next.js 16+ mengganti konvensi "middleware.ts" → "proxy.ts")
 * Proteksi route server-side untuk DHKP Desa Karang Sengon.
 *
 * Strategi: cek cookie penanda sesi "dhkp_session" yang di-set saat login
 * via POST /api/auth/session. Keamanan data tetap dijamin Firestore Security
 * Rules (UID allowlist) — bukan Firebase Admin token verification.
 */

const PUBLIC_PATHS = ['/login', '/offline', '/api/'];

export function middleware(request: NextRequest) {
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
