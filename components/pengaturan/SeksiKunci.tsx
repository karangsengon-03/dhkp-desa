'use client';

import { Lock, Unlock, ShieldAlert } from 'lucide-react';
import { useToggleLock } from '@/hooks/useToggleLock';
import { formatTimestamp } from '@/lib/format';
import { SectionHeader } from './SectionHeader';

// SeksiKunci tidak lagi menerima props lock/userEmail secara manual.
// Semua logic lock diambil dari useToggleLock yang juga dipakai Header —
// satu sumber kebenaran, tidak ada duplikasi.
export function SeksiKunci() {
  const {
    isLocked,
    lockedBy,
    lockedAt,
    loading: lockLoading,
    toggleLock,
  } = useToggleLock();

  return (
    <div className="card" style={{ padding: 'var(--s5)' }}>
      <SectionHeader
        icon={
          isLocked
            ? <Lock size={18} style={{ color: 'var(--c-inv)' }} />
            : <Unlock size={18} style={{ color: 'var(--c-inv)' }} />
        }
        iconBg={isLocked ? 'var(--c-err)' : 'var(--c-ok)'}
        title="Kunci Data Global"
        sub="Mencegah semua pengguna mengubah data ketika aktif"
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s3)', padding: 'var(--s4)', borderRadius: 'var(--r-md)', border: `1px solid ${isLocked ? 'var(--c-err)' : 'var(--c-border)'}`, background: isLocked ? 'var(--c-err-soft)' : 'var(--c-bg)', marginBottom: 'var(--s4)' }}>
        {isLocked
          ? <ShieldAlert size={18} style={{ color: 'var(--c-err)', flexShrink: 0 }} />
          : <Unlock size={18} style={{ color: 'var(--c-ok)', flexShrink: 0 }} />
        }
        <div>
          <div style={{ fontWeight: 600, fontSize: 'var(--t-sm)', color: isLocked ? 'var(--c-err)' : 'var(--c-ok)' }}>
            {isLocked ? 'Data Sedang Dikunci' : 'Data Tidak Dikunci'}
          </div>
          {isLocked && lockedBy && (
            <div style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)', marginTop: 2 }}>
              Dikunci oleh: <strong>{lockedBy}</strong>
              {lockedAt && (
                <> · {formatTimestamp(lockedAt)}</>
              )}
            </div>
          )}
        </div>
      </div>

      <button
        className={`btn ${isLocked ? 'btn-danger' : 'btn-primary'}`}
        onClick={toggleLock}
        disabled={lockLoading}
        style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'var(--t-sm)' }}
      >
        {isLocked ? <Unlock size={14} /> : <Lock size={14} />}
        {lockLoading ? 'Memproses...' : isLocked ? 'Buka Kunci Data' : 'Kunci Semua Data'}
      </button>
    </div>
  );
}
