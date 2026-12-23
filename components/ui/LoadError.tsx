'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';

interface LoadErrorProps {
  error: Error;
  onRetry: () => void;
}

/** Pesan galat saat data gagal dimuat, pengganti putaran tanpa akhir. */
export function LoadError({ error, onRetry }: LoadErrorProps) {
  const denied = (error as { code?: string }).code === 'permission-denied';
  return (
    <div role="alert" className="card flex flex-col items-center gap-3 text-center" style={{ padding: 'var(--s8)', margin: 'var(--s4) 0' }}>
      <AlertTriangle size={32} style={{ color: 'var(--c-err)' }} />
      <p style={{ fontWeight: 700, color: 'var(--c-t1)', fontSize: 'var(--t-base)' }}>Data gagal dimuat</p>
      <p style={{ color: 'var(--c-t3)', fontSize: 'var(--t-sm)', maxWidth: 380 }}>
        {denied
          ? 'Akun ini tidak punya izin membaca data. Pastikan masuk dengan akun petugas.'
          : 'Periksa koneksi internet, lalu coba lagi.'}
      </p>
      <button className="btn btn-primary" onClick={onRetry}>
        <RefreshCw size={16} /> Coba Lagi
      </button>
    </div>
  );
}
