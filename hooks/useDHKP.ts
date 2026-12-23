'use client';

import { useCallback } from 'react';
import { subscribeDHKP } from '@/lib/firestore';
import { DHKPRecord } from '@/types';
import { useSubscription } from './useSubscription';

const EMPTY: DHKPRecord[] = [];

export function useDHKP(tahun: number) {
  const subscribe = useCallback(
    (next: (r: DHKPRecord[]) => void, error: (e: Error) => void) => subscribeDHKP(tahun, next, error),
    [tahun],
  );
  const { data, loading, error, retry } = useSubscription(subscribe, EMPTY);
  return { records: data, loading, error, retry };
}
