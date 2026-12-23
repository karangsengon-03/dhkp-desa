'use client';

import { useSyncExternalStore, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'dhkp_theme';
type Theme = 'light' | 'dark';

// listeners module-level agar toggleTheme() dari komponen manapun memicu
// re-baca snapshot lewat mekanisme useSyncExternalStore yang sama, tanpa
// perlu setState manual di useEffect.
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

const DARK_QUERY = '(prefers-color-scheme: dark)';

function subscribe(callback: () => void) {
  listeners.add(callback);
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener('change', callback);
  return () => {
    listeners.delete(callback);
    media.removeEventListener('change', callback);
  };
}

function getSnapshot(): Theme {
  const saved = localStorage.getItem(STORAGE_KEY) as Theme | null;
  // Sama dengan skrip anti-kedip di app/layout.tsx
  return saved || (window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light');
}

// Server tidak punya localStorage — snapshot server & hydration render
// pertama di client selalu 'light' agar HTML keduanya identik (mencegah
// hydration mismatch). useSyncExternalStore otomatis re-render dengan
// nilai asli dari getSnapshot() setelah hydration selesai.
function getServerSnapshot(): Theme {
  return 'light';
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  // Sinkronkan atribut DOM setiap kali `theme` berubah — genuinely
  // side-effect ke sistem eksternal (DOM di luar React), jadi tetap pakai
  // useEffect (bukan setState, sehingga tidak kena set-state-in-effect).
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    const next: Theme = theme === 'light' ? 'dark' : 'light';
    localStorage.setItem(STORAGE_KEY, next);
    notify();
  }, [theme]);

  return { theme, toggleTheme };
}
