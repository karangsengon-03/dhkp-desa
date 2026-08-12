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
  const [entri, setEntri] = useState<HistoriEntri[]>([]);
  // Tanpa nop, tidak ada subscription yang perlu ditunggu — loading untuk
  // cabang ini murni derived dari nop, tanpa perlu effect jalan sama sekali.
  // Dengan nop, loading di-derive dari nop mana yang subscription-nya sudah
  // pernah emit data.
  const [loadedNop, setLoadedNop] = useState<string | null>(null);
  const loading = nop !== null && loadedNop !== nop;

  useEffect(() => {
    if (!nop) return;
    const unsub = subscribeHistoriEntri(nop, (data) => {
      setEntri(data);
      setLoadedNop(nop);
    });
    return unsub;
  }, [nop]);

  return { entri, loading };
}
