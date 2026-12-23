/**
 * hooks/useToggleLock.ts
 *
 * Custom hook untuk toggle global lock data DHKP.
 * Dibuat untuk menghilangkan duplikasi logic yang sebelumnya ada di:
 *   - components/layout/Header.tsx (tombol lock di header)
 *   - components/pengaturan/SeksiKunci.tsx (kunci di halaman pengaturan)
 *
 * Kedua lokasi sekarang menggunakan hook yang sama — satu sumber kebenaran.
 */
'use client';

import { useState } from 'react';
import { useAuth } from './useAuth';
import { useGlobalLock } from './useGlobalLock';
import { setGlobalLock } from '@/lib/firestore';
import { savedMessage } from '@/lib/write';
import { useToast } from '@/components/ui/Toast';

interface UseToggleLockReturn {
  isLocked:     boolean;
  lockedBy?:    string;
  lockedAt?:    { seconds: number; nanoseconds: number };
  loading:      boolean;
  /** Minta konfirmasi lalu ubah status kunci */
  toggleLock:   () => Promise<void>;
}

export function useToggleLock(): UseToggleLockReturn {
  const { user }    = useAuth();
  const lock        = useGlobalLock();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);

  async function toggleLock(): Promise<void> {
    if (!user?.email) return;
    setLoading(true);
    try {
      const next = !lock.isLocked;
      if (!window.confirm(next
        ? 'Kunci data? Semua petugas tidak bisa menambah, mengubah, atau menghapus sampai kunci dibuka.'
        : 'Buka kunci data? Data bisa diubah lagi oleh semua petugas.')) return;
      const status = await setGlobalLock(next);
      showToast(savedMessage(status, next ? 'Data berhasil dikunci' : 'Kunci data berhasil dibuka'), 'success');
    } catch {
      showToast('Gagal mengubah status kunci', 'danger');
    } finally {
      setLoading(false);
    }
  }

  return {
    isLocked:  lock.isLocked,
    lockedBy:  lock.lockedBy,
    lockedAt:  lock.lockedAt,
    loading,
    toggleLock,
  };
}
