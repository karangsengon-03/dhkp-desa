'use client';

import { useState } from 'react';
import { KeyRound, User } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { SectionHeader } from './SectionHeader';

interface SeksiAkunProps {
  userEmail: string | null;
  userDisplayName: string | null;
}

export function SeksiAkun({ userEmail, userDisplayName }: SeksiAkunProps) {
  const { showToast } = useToast();
  const [resetLoading, setResetLoading] = useState(false);

  async function handleResetPassword() {
    if (!userEmail) return;
    setResetLoading(true);
    try {
      await sendPasswordResetEmail(auth, userEmail);
      showToast(`Link reset dikirim ke ${userEmail}`, 'success');
    } catch {
      showToast('Gagal mengirim email reset', 'danger');
    } finally {
      setResetLoading(false);
    }
  }

  return (
    <div className="card" style={{ padding: 'var(--s5)' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', marginBottom: 'var(--s4)' }}>
        <div style={{ width: 48, height: 48, borderRadius: 'var(--r-md)', background: 'var(--c-navy)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginBottom: 'var(--s3)' }}>
          <User size={20} style={{ color: 'var(--c-inv)' }} />
        </div>
        <div style={{ fontWeight: 700, fontSize: 'var(--t-base)', color: 'var(--c-t1)' }}>Akun &amp; Keamanan</div>
        <div style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)', marginTop: 4 }}>Informasi akun yang sedang login</div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s4)', padding: 'var(--s4)', borderRadius: 'var(--r-md)', background: 'var(--c-bg)', border: '1px solid var(--c-border)', marginTop: 'var(--s4)', marginBottom: 'var(--s3)' }}>
        <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--c-navy)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--c-inv)', fontWeight: 700, fontSize: 'var(--t-base)', flexShrink: 0 }}>
          {(userDisplayName || userEmail || 'U').charAt(0).toUpperCase()}
        </div>
        <div>
          <div style={{ fontWeight: 600, fontSize: 'var(--t-sm)', color: 'var(--c-t1)' }}>
            {userDisplayName || userEmail || 'Pengguna'}
          </div>
          <div style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)', marginTop: 2 }}>{userEmail || '—'}</div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--s3)', padding: 'var(--s4)', borderRadius: 'var(--r-md)', background: 'var(--c-bg)', border: '1px solid var(--c-border)' }}>
        <KeyRound size={16} style={{ color: 'var(--c-t3)', marginTop: 2, flexShrink: 0 }} />
        <div>
          <div style={{ fontWeight: 600, fontSize: 'var(--t-sm)', color: 'var(--c-t1)' }}>Ganti Password</div>
          <div style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)', margin: '4px 0 12px' }}>
            Link reset password akan dikirim ke <strong>{userEmail}</strong>.
          </div>
          <button
            className="btn btn-secondary btn-sm"
            onClick={handleResetPassword}
            disabled={resetLoading}
            style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'var(--t-xs)' }}
          >
            <KeyRound size={13} />
            {resetLoading ? 'Mengirim...' : 'Kirim Link Reset Password'}
          </button>
        </div>
      </div>
    </div>
  );
}
