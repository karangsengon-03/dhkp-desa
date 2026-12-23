'use client';

/**
 * Langganan data real-time dengan status memuat, galat, dan "coba lagi".
 * `subscribe` harus stabil (useCallback); ganti identitasnya untuk berlangganan ulang.
 */

import { useState, useEffect, useCallback } from 'react';

type Subscribe<T> = (next: (data: T) => void, error: (e: Error) => void) => () => void;

export function useSubscription<T>(subscribe: Subscribe<T>, initial: T) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    source: Subscribe<T> | null;
    attempt: number;
    data: T;
    error: Error | null;
  }>({ source: null, attempt: 0, data: initial, error: null });

  useEffect(
    () =>
      subscribe(
        (data) => setState({ source: subscribe, attempt, data, error: null }),
        (error) => setState({ source: subscribe, attempt, data: initial, error }),
      ),
    // `initial` sengaja tidak jadi dependensi (biasanya literal baru tiap render)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [subscribe, attempt],
  );

  const current = state.source === subscribe && state.attempt === attempt;
  const retry = useCallback(() => setAttempt((a) => a + 1), []);

  return {
    data: current ? state.data : initial,
    loading: !current,
    error: current ? state.error : null,
    retry,
  };
}
