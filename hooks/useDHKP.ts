'use client';

import { useState, useEffect } from 'react';
import { subscribeDHKP } from '@/lib/firestore';
import { DHKPRecord } from '@/types';

export function useDHKP(tahun: number) {
  const [records, setRecords] = useState<DHKPRecord[]>([]);
  // loading di-derive dari tahun mana yang subscription-nya sudah pernah
  // emit data, bukan useState terpisah yang di-set sinkron di body efek.
  // subscribeDHKP bersifat realtime (onSnapshot) sehingga bisa emit
  // berkali-kali untuk tahun yang sama — loadedTahun tetap benar karena
  // hanya berubah saat tahun berpindah.
  const [loadedTahun, setLoadedTahun] = useState<number | null>(null);
  const loading = loadedTahun !== tahun;

  useEffect(() => {
    const unsub = subscribeDHKP(tahun, (data) => {
      setRecords(data);
      setLoadedTahun(tahun);
    });
    return unsub;
  }, [tahun]);

  return { records, loading };
}
