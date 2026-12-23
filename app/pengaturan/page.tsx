'use client';

import { useState, useEffect } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { LockBanner } from '@/components/dhkp/LockBanner';
import { useGlobalLock } from '@/hooks/useGlobalLock';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/ui/Toast';
import { getAppInfo } from '@/lib/firestore';
import { AppInfo } from '@/types';
import { SeksiAkun } from '@/components/pengaturan/SeksiAkun';
import { SeksiInfoDesa } from '@/components/pengaturan/SeksiInfoDesa';
import { SeksiCadangan } from '@/components/pengaturan/SeksiCadangan';
import { RefreshCw, Info } from 'lucide-react';

// Versi dibaca dari package.json (lewat next.config.ts) — bukan hardcode,
// agar UI selalu sinkron dengan versi rilis aktual tanpa perlu diubah manual.
const APP_VERSION = `v${process.env.NEXT_PUBLIC_APP_VERSION ?? '0.0.0'}`;

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'center', textAlign: 'center' }}>
      <span style={{ fontSize: 'var(--t-xs)', fontWeight: 500, color: 'var(--c-t3)' }}>{label}</span>
      <span style={{ fontSize: 'var(--t-sm)', fontWeight: 600, color: 'var(--c-t1)' }}>{value}</span>
    </div>
  );
}

export default function PengaturanPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const lock = useGlobalLock();

  const [appInfo, setAppInfoState] = useState<AppInfo>({
    kecamatan: '', desaKelurahan: '', tempatPembayaran: '',
    propinsi: '', kotaKab: '', logoKiri: '', logoKanan: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getAppInfo()
      .then((info) => { if (info) setAppInfoState(info); })
      .catch(() => showToast('Gagal memuat pengaturan', 'danger'))
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleChange(field: keyof AppInfo, value: string) {
    setAppInfoState((prev) => ({ ...prev, [field]: value }));
  }

  if (loading) {
    return (
      <AppShell>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 'var(--s12) 0', gap: 'var(--s3)' }}>
          <RefreshCw size={20} className="animate-spin" style={{ color: 'var(--c-brand-icon)' }} />
          <span style={{ color: 'var(--c-t3)', fontSize: 'var(--t-sm)' }}>Memuat pengaturan...</span>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <LockBanner lock={lock} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s4)', maxWidth: 560, margin: '0 auto' }}>

        {/* Akun & Keamanan */}
        <SeksiAkun
          userEmail={user?.email ?? null}
          userDisplayName={user?.displayName ?? null}
        />

        {/* Informasi Desa */}
        <SeksiInfoDesa
          appInfo={appInfo}
          saving={saving}
          onSaving={setSaving}
          onChange={handleChange}
        />

        {/* Cadangan Data */}
        <SeksiCadangan />

        {/* Info Aplikasi */}
        <div className="card" style={{ padding: 'var(--s5)' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', marginBottom: 'var(--s4)' }}>
            <div style={{ width: 48, height: 48, borderRadius: 'var(--r-md)', background: 'var(--c-t3)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginBottom: 'var(--s3)' }}>
              <Info size={20} style={{ color: 'var(--c-inv)' }} />
            </div>
            <div style={{ fontWeight: 700, fontSize: 'var(--t-base)', color: 'var(--c-t1)' }}>Informasi Aplikasi</div>
            <div style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)', marginTop: 4 }}>Versi dan detail teknis</div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 'var(--s4)' }}>
            <InfoRow label="Nama Aplikasi" value="DHKP Desa Karang Sengon" />
            <InfoRow label="Versi" value={APP_VERSION} />
            <InfoRow label="Platform" value="Next.js + Firebase" />
            <InfoRow label="Desa" value="Karang Sengon, Klabang, Bondowoso" />
          </div>
        </div>

      </div>
    </AppShell>
  );
}
