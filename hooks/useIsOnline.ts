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

import { useState, useEffect } from 'react';

export function useIsOnline(): boolean {
  // Inisialisasi dengan status aktual saat mount
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    // Set state setelah hydration agar tidak ada SSR mismatch
    setIsOnline(navigator.onLine);

    function handleOnline()  { setIsOnline(true);  }
    function handleOffline() { setIsOnline(false); }

    window.addEventListener('online',  handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online',  handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
