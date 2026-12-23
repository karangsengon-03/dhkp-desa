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
  return signOut(auth);
}

/**
 * Aplikasi tidak menyimpan kata sandi; itu tugas pengelola sandi peramban.
 * Versi lama menyimpannya sebagai teks biasa di localStorage. Salinan itu dipakai
 * untuk mengisi formulir satu kali lagi, lalu dihapus setelah berhasil masuk.
 */
const LEGACY_KEY = 'dhkp_saved_user';

export function getLegacyCredentials(): { email?: string; password?: string } | null {
  if (typeof window === 'undefined') return null;
  try {
    return JSON.parse(localStorage.getItem(LEGACY_KEY) ?? 'null');
  } catch {
    return null;
  }
}

export function removeLegacyCredentials(): void {
  localStorage.removeItem(LEGACY_KEY);
}

type PasswordCredentialCtor = new (data: { id: string; password: string }) => Credential;

/** Minta peramban menawarkan "Simpan kata sandi" (Chrome/Edge; lainnya otomatis dari formulir) */
export async function offerPasswordSave(email: string, password: string): Promise<void> {
  const Ctor = (window as unknown as { PasswordCredential?: PasswordCredentialCtor }).PasswordCredential;
  if (!Ctor) return;
  try {
    await navigator.credentials.store(new Ctor({ id: email, password }));
  } catch {
    // Ditolak atau tidak didukung: tidak menghalangi masuk
  }
}
