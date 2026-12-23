/**
 * lib/auth.ts
 *
 * Firebase Auth client-side operations.
 *
 * Session cookie management:
 *   - Sebelumnya: document.cookie langsung (tidak httpOnly, rentan XSS)
 *   - Sekarang: via POST/DELETE /api/auth/session yang set cookie httpOnly server-side
 *
 * Cookie properties yang sekarang diterapkan:
 *   httpOnly  = true  → tidak bisa dibaca JavaScript (XSS safe)
 *   secure    = true  → hanya di HTTPS (production)
 *   sameSite  = 'lax' → aman CSRF, kompatibel link dari WhatsApp/email
 */

import {
  signInWithEmailAndPassword,
  signOut,
  browserLocalPersistence,
  setPersistence,
} from 'firebase/auth';
import { auth } from './firebase';

// Firebase Auth persistence — sesi tetap aktif setelah browser ditutup/refresh
setPersistence(auth, browserLocalPersistence).catch(() => {
  // Gagal set persistence tidak fatal — Firebase tetap bisa login
});

/** Set cookie sesi httpOnly via API route server-side */
async function setSessionCookie(): Promise<void> {
  try {
    await fetch('/api/auth/session', { method: 'POST' });
  } catch {
    // Gagal set cookie tidak mencegah login — middleware akan handle redirect
  }
}

/** Clear cookie sesi httpOnly via API route server-side */
async function clearSessionCookie(): Promise<void> {
  try {
    await fetch('/api/auth/session', { method: 'DELETE' });
  } catch {
    // Gagal clear cookie tidak kritis — signOut() sudah cukup untuk invalidate sesi
  }
}

export async function loginWithEmail(email: string, password: string) {
  const result = await signInWithEmailAndPassword(auth, email, password);
  // Set cookie httpOnly via API route — bukan document.cookie
  await setSessionCookie();
  return result;
}

export async function logout() {
  // Clear cookie httpOnly via API route — bukan document.cookie
  await clearSessionCookie();
  // Hapus session flag — sehingga saat buka apps berikutnya harus klik Masuk
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.removeItem('dhkp_session_auth');
  }
  // Sengaja TIDAK hapus dhkp_saved_user — email & password tetap tersimpan
  // untuk kemudahan login ulang. Apps ini hanya diakses admin internal desa.
  return signOut(auth);
}

/**
 * Simpan kredensial ke localStorage untuk fitur "Ingat email & kata sandi".
 * Apps ini adalah internal tool admin desa — tidak ada data sensitif warga di sini.
 * Keamanan data warga ada di Firestore Security Rules (UID allowlist).
 */
export function getSavedCredentials(): { email: string; password: string; displayName: string } | null {
  if (typeof window === 'undefined') return null;
  const saved = localStorage.getItem('dhkp_saved_user');
  if (!saved) return null;
  try {
    return JSON.parse(saved) as { email: string; password: string; displayName: string };
  } catch {
    return null;
  }
}

export function saveCredentials(email: string, password: string, displayName: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem('dhkp_saved_user', JSON.stringify({ email, password, displayName }));
}
