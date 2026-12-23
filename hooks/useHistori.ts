'use client';

/**
 * hooks/useHistori.ts
 * Real-time subscription ke data histori kepemilikan tanah.
 */

import { useCallback } from 'react';
import { subscribeHistoriTanah, subscribeHistoriEntri } from '@/lib/firestore';
import { HistoriTanah, HistoriEntri } from '@/types';
import { useSubscription } from './useSubscription';

const NO_LIST: HistoriTanah[] = [];
const NO_ENTRI: HistoriEntri[] = [];

/** Semua dokumen histori (untuk halaman daftar) */
export function useHistoriList() {
  const { data, loading, error, retry } = useSubscription(subscribeHistoriTanah, NO_LIST);
  return { list: data, loading, error, retry };
}

/** Entri dalam satu dokumen histori (untuk halaman detail) */
export function useHistoriEntri(nop: string) {
  const subscribe = useCallback(
    (next: (e: HistoriEntri[]) => void, error: (e: Error) => void) => subscribeHistoriEntri(nop, next, error),
    [nop],
  );
  const { data, loading, error, retry } = useSubscription(subscribe, NO_ENTRI);
  return { entri: data, loading, error, retry };
}
