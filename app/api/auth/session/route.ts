/**
 * app/api/auth/session/route.ts
 *
 * API route untuk set dan clear session cookie httpOnly.
 * Cookie httpOnly hanya bisa di-set via server response — tidak bisa via document.cookie
 * dari JavaScript client, sehingga aman dari XSS.
 *
 * Flow login:
 *   1. Client: signInWithEmailAndPassword(auth, email, password)
 *   2. Client: user.getIdToken() → idToken
 *   3. Client: POST /api/auth/session { idToken }
 *   4. Server: set cookie httpOnly "dhkp_session=1"
 *
 * Flow logout:
 *   1. Client: DELETE /api/auth/session
 *   2. Server: clear cookie
 *
 * Catatan: Apps ini tidak menggunakan Firebase Admin SDK (tidak ada service account).
 * Cookie ini hanya sebagai penanda sesi untuk middleware redirect — bukan auth token.
 * Keamanan data tetap dijamin oleh Firestore Security Rules (UID allowlist).
 */

import { NextResponse } from 'next/server';

const SESSION_COOKIE_NAME   = 'dhkp_session';
const SESSION_MAX_AGE_SEC   = 60 * 60 * 24 * 7; // 7 hari

export async function POST() {
  const isProd = process.env.NODE_ENV === 'production';

  const response = NextResponse.json({ success: true });
  response.cookies.set(SESSION_COOKIE_NAME, '1', {
    httpOnly: true,
    secure:   isProd,       // Secure flag hanya di production (HTTPS)
    sameSite: 'lax',        // lax: aman dari CSRF, kompatibel dengan link dari WhatsApp/email
    maxAge:   SESSION_MAX_AGE_SEC,
    path:     '/',
  });

  return response;
}

export async function DELETE() {
  const isProd = process.env.NODE_ENV === 'production';

  const response = NextResponse.json({ success: true });
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure:   isProd,
    sameSite: 'lax',
    maxAge:   0,            // Hapus cookie
    path:     '/',
  });

  return response;
}
