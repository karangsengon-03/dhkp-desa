'use client';

import { useSyncExternalStore } from 'react';

const QUERY = '(max-width: 767px)';

function subscribe(notify: () => void) {
  const m = window.matchMedia(QUERY);
  m.addEventListener('change', notify);
  return () => m.removeEventListener('change', notify);
}

/** Layar selebar ponsel: daftar data tampil sebagai kartu, bukan tabel */
export function useIsPhone(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
}
