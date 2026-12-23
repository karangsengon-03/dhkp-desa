'use client';

/**
 * hooks/useNetworkStatus.ts
 * Side-effect only: tampilkan toast saat koneksi internet berubah.
 * Tidak me-return nilai — gunakan useIsOnline() untuk boolean reaktif.
 *
 * Pasang sekali di AppShell agar toast muncul di semua halaman.
 */

import { useEffect, useRef } from 'react';
import { useToast } from '@/components/ui/Toast';

export function useNetworkStatus() {
  const { showToast } = useToast();

  // Gunakan ref agar handler online/offline selalu memanggil versi terbaru
  // showToast tanpa perlu showToast di dependency array (menghindari re-register
  // event listener setiap kali Toast context re-render)
  const showToastRef = useRef(showToast);
  useEffect(() => { showToastRef.current = showToast; });

  // Ref untuk mencegah toast muncul saat pertama kali mount
  const isFirstMount = useRef(true);

  useEffect(() => {
    // Tandai bahwa mount awal sudah lewat setelah satu tick
    const timer = setTimeout(() => {
      isFirstMount.current = false;
    }, 500);

    function handleOffline() {
      if (!isFirstMount.current) {
        showToastRef.current('Koneksi terputus. Perubahan disimpan di perangkat dulu.', 'warning');
      }
    }

    function handleOnline() {
      if (!isFirstMount.current) {
        showToastRef.current('Koneksi internet pulih.', 'success');
      }
    }

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online',  handleOnline);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online',  handleOnline);
    };
  }, []); // [] aman karena showToast dikaptus via ref di atas
}
