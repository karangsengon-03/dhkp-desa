'use client';

/**
 * hooks/useIsOnline.ts
 * Kembalikan status koneksi internet sebagai boolean reaktif.
 * Dipakai oleh OfflineIndicator untuk menampilkan/menyembunyikan banner.
 *
 * Dipisahkan dari useNetworkStatus (yang hanya side-effect toast) agar:
 *   - useNetworkStatus tetap stateless (tidak re-render semua consumer)
 *   - OfflineIndicator punya boolean yang bisa di-derive ke UI
 */

import { useSyncExternalStore } from 'react';

function subscribe(callback: () => void) {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getSnapshot() {
  return navigator.onLine;
}

// Snapshot yang dipakai untuk SSR maupun hydration render pertama di
// client — selalu true agar HTML server & client render pertama identik
// (navigator tidak ada di server). useSyncExternalStore lalu otomatis
// re-render dengan nilai asli dari getSnapshot() setelah hydration selesai,
// tanpa perlu setState manual di useEffect sama sekali.
function getServerSnapshot() {
  return true;
}

export function useIsOnline(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
