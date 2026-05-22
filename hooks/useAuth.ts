'use client';

import { useState, useEffect } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from '@/lib/firebase';

export function useAuth() {
  const [user,    setUser]    = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);

      if (!u) {
        // Firebase tidak ada sesi aktif — hapus cookie agar proxy
        // tidak bypass login saat user buka browser baru
        fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
      }
    });
    return unsub;
  }, []);

  return { user, loading };
}
