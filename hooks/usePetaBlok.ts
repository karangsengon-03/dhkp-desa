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
  const [pins,    setPins]    = useState<PetaPin[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!blokId) { setLoading(false); return; }
    const unsub = subscribePetaPin(blokId, (data) => {
      setPins(data);
      setLoading(false);
    });
    return unsub;
  }, [blokId]);

  return { pins, loading };
}
