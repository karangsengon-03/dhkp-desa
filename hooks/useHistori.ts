'use client';

/**
 * hooks/useHistori.ts
 * Real-time subscription ke data histori kepemilikan tanah.
 */

import { useState, useEffect } from 'react';
import { subscribeHistoriTanah, subscribeHistoriEntri } from '@/lib/firestore';
import { HistoriTanah, HistoriEntri } from '@/types';

/** Semua dokumen histori (untuk halaman daftar) */
export function useHistoriList() {
  const [list,    setList]    = useState<HistoriTanah[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = subscribeHistoriTanah((data) => {
      setList(data);
      setLoading(false);
    });
    return unsub;
  }, []);

  return { list, loading };
}

/** Entri dalam satu dokumen histori (untuk halaman detail) */
export function useHistoriEntri(nop: string | null) {
  const [entri,   setEntri]   = useState<HistoriEntri[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!nop) { setLoading(false); return; }
    const unsub = subscribeHistoriEntri(nop, (data) => {
      setEntri(data);
      setLoading(false);
    });
    return unsub;
  }, [nop]);

  return { entri, loading };
}
