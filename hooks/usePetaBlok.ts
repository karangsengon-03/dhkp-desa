'use client';

/**
 * hooks/usePetaBlok.ts
 * Real-time subscription ke data peta blok dan pin.
 */

import { useCallback } from 'react';
import { subscribePetaBlok, subscribePetaPin } from '@/lib/firestore';
import { PetaBlok, PetaPin } from '@/types';
import { useSubscription } from './useSubscription';

const NO_BLOKS: PetaBlok[] = [];
const NO_PINS: PetaPin[] = [];

/** Semua blok (untuk halaman daftar) */
export function usePetaBlokList() {
  const { data, loading, error, retry } = useSubscription(subscribePetaBlok, NO_BLOKS);
  return { bloks: data, loading, error, retry };
}

/** Pin dalam satu blok (untuk halaman detail blok) */
export function usePetaPin(blokId: string) {
  const subscribe = useCallback(
    (next: (p: PetaPin[]) => void, error: (e: Error) => void) => subscribePetaPin(blokId, next, error),
    [blokId],
  );
  const { data, loading, error, retry } = useSubscription(subscribe, NO_PINS);
  return { pins: data, loading, error, retry };
}
