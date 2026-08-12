'use client';

/**
 * hooks/usePetaBlok.ts
 * Real-time subscription ke data peta blok dan pin.
 */

import { useState, useEffect } from 'react';
import { subscribePetaBlok, subscribePetaPin } from '@/lib/firestore';
import { PetaBlok, PetaPin } from '@/types';

/** Semua blok (untuk halaman daftar) */
export function usePetaBlokList() {
  const [bloks,   setBloks]   = useState<PetaBlok[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = subscribePetaBlok((data) => {
      setBloks(data);
      setLoading(false);
    });
    return unsub;
  }, []);

  return { bloks, loading };
}

/** Pin dalam satu blok (untuk halaman detail blok) */
export function usePetaPin(blokId: string | null) {
  const [pins, setPins] = useState<PetaPin[]>([]);
  // Tanpa blokId, tidak ada subscription yang perlu ditunggu — loading
  // untuk cabang ini murni derived dari blokId, tanpa perlu effect jalan.
  // Dengan blokId, loading di-derive dari blokId mana yang subscription-nya
  // sudah pernah emit data.
  const [loadedBlokId, setLoadedBlokId] = useState<string | null>(null);
  const loading = blokId !== null && loadedBlokId !== blokId;

  useEffect(() => {
    if (!blokId) return;
    const unsub = subscribePetaPin(blokId, (data) => {
      setPins(data);
      setLoadedBlokId(blokId);
    });
    return unsub;
  }, [blokId]);

  return { pins, loading };
}
