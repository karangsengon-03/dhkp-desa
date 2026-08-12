/**
 * components/shared/offline-indicator.tsx
 *
 * Banner persisten yang muncul ketika koneksi internet terputus.
 * Kritis untuk operator desa di daerah dengan koneksi tidak stabil.
 *
 * Perbedaan dari toast:
 *   - Toast hilang setelah beberapa detik — operator bisa lupa statusnya
 *   - Banner ini TETAP TAMPIL selama offline dan hilang saat online kembali
 *
 * Pasang di AppShell agar muncul di semua halaman.
 */
'use client';

import { WifiOff, Wifi } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { useIsOnline } from '@/hooks/useIsOnline';
import { zIndex } from '@/tokens';

export function OfflineIndicator() {
  const isOnline = useIsOnline();
  const [wasOffline, setWasOffline]           = useState(false);
  const [showReconnected, setShowReconnected] = useState(false);
  // Lacak isOnline dari render sebelumnya agar transisi offline->online
  // (bukan sekadar isOnline saat ini) yang memicu setState, dijalankan
  // di event handler style (dalam kondisi transisi), bukan sinkron
  // tak bersyarat di body efek.
  const prevOnlineRef = useRef(isOnline);

  useEffect(() => {
    const justWentOffline = prevOnlineRef.current && !isOnline;
    const justCameOnline  = !prevOnlineRef.current && isOnline;
    prevOnlineRef.current = isOnline;

    if (justWentOffline) {
      setWasOffline(true);
      setShowReconnected(false);
      return;
    }
    if (justCameOnline && wasOffline) {
      setShowReconnected(true);
      const timer = setTimeout(() => {
        setShowReconnected(false);
        setWasOffline(false);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [isOnline, wasOffline]);

  // Tidak tampil jika online dan tidak pernah offline dalam sesi ini
  if (isOnline && !showReconnected) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      style={{
        position: 'fixed',
        top: 0, left: 0, right: 0,
        // zIndex.banner (35): di atas header (sticky:30) dan di bawah sidebar backdrop (overlay:40)
        zIndex: zIndex.banner,
        padding: '10px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        fontSize: 14,
        fontWeight: 600,
        lineHeight: 1.4,
        textAlign: 'center',
        background: isOnline ? 'var(--c-ok)' : 'var(--c-t1)',
        color: 'var(--c-inv)',
        boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
        transition: 'background 300ms ease',
      }}
    >
      {isOnline ? (
        <>
          <Wifi size={16} aria-hidden />
          <span>Koneksi pulih — data tersinkron kembali</span>
        </>
      ) : (
        <>
          <WifiOff size={16} aria-hidden />
          <span>Tidak ada koneksi — simpan data ditangguhkan hingga koneksi pulih</span>
        </>
      )}
    </div>
  );
}
