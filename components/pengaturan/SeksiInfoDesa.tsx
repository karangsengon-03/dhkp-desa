'use client';

import { useRef } from 'react';
import Image from 'next/image';
import { Image as ImageIcon, Save, Building2 } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { AppInfo } from '@/types';
import { updateAppInfo } from '@/lib/firestore';
import { savedMessage } from '@/lib/write';
import { compressLogo } from '@/lib/imageCompress';
import { SectionHeader } from './SectionHeader';

interface SeksiInfoDesaProps {
  appInfo: AppInfo;
  saving: boolean;
  onSaving: (v: boolean) => void;
  onChange: (field: keyof AppInfo, value: string) => void;
}

export function SeksiInfoDesa({ appInfo, saving, onSaving, onChange }: SeksiInfoDesaProps) {
  const { showToast } = useToast();
  const logoKiriRef = useRef<HTMLInputElement>(null);
  const logoKananRef = useRef<HTMLInputElement>(null);

  async function handleLogoUpload(field: 'logoKiri' | 'logoKanan', e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      onChange(field, await compressLogo(file));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memproses logo', 'danger');
    }
  }

  async function handleSave() {
    onSaving(true);
    try {
      const status = await updateAppInfo(appInfo);
      showToast(savedMessage(status, 'Pengaturan berhasil disimpan'), 'success');
    } catch {
      showToast('Gagal menyimpan pengaturan', 'danger');
    } finally {
      onSaving(false);
    }
  }

  return (
    <div className="card" style={{ padding: 'var(--s5)' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', marginBottom: 'var(--s4)' }}>
        <div style={{ width: 48, height: 48, borderRadius: 'var(--r-md)', background: 'var(--c-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginBottom: 'var(--s3)' }}>
          <Building2 size={20} style={{ color: 'var(--c-accent-text)' }} />
        </div>
        <div style={{ fontWeight: 700, fontSize: 'var(--t-base)', color: 'var(--c-t1)' }}>Informasi Desa</div>
        <div style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)', marginTop: 4 }}>Data yang tampil di header cetak dan rekap</div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 'var(--s4)', marginTop: 'var(--s4)', marginBottom: 'var(--s5)' }}>
        {(([
          ['propinsi', 'Provinsi', 'Contoh: Jawa Timur'],
          ['kotaKab', 'Kota / Kabupaten', 'Contoh: Kabupaten Bondowoso'],
          ['kecamatan', 'Kecamatan', 'Contoh: Klabang'],
          ['desaKelurahan', 'Desa / Kelurahan', 'Contoh: Karang Sengon'],
          ['tempatPembayaran', 'Tempat Pembayaran', 'Contoh: Bank Jatim'],
        ]) as [keyof AppInfo, string, string][]).map(([field, label, placeholder]) => (
          <Input
            key={field}
            label={label}
            value={appInfo[field] as string}
            onChange={(e) => onChange(field, e.target.value)}
            placeholder={placeholder}
          />
        ))}
      </div>

      {/* Logo Upload */}
      <div style={{ marginBottom: 'var(--s5)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s2)', marginBottom: 'var(--s2)' }}>
          <ImageIcon size={13} style={{ color: 'var(--c-t3)' }} />
          <span style={{ fontSize: 'var(--t-xs)', fontWeight: 600, color: 'var(--c-t3)' }}>Logo Header</span>
          <span style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t4)' }}>PNG/JPG/SVG · diperkecil otomatis</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--s4)' }}>
          {(['logoKiri', 'logoKanan'] as const).map((field) => (
            <div key={field}>
              <div style={{ fontSize: 'var(--t-xs)', fontWeight: 500, color: 'var(--c-t3)', marginBottom: 6 }}>
                Logo {field === 'logoKiri' ? 'Kiri' : 'Kanan'}
              </div>
              <div
                role="button"
                tabIndex={0}
                aria-label={`Unggah logo ${field === 'logoKiri' ? 'kiri' : 'kanan'}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    (field === 'logoKiri' ? logoKiriRef : logoKananRef).current?.click();
                  }
                }}
                onClick={() => (field === 'logoKiri' ? logoKiriRef : logoKananRef).current?.click()}
                style={{ border: '2px dashed var(--c-border)', borderRadius: 'var(--r-md)', minHeight: 90, padding: 'var(--s4)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', gap: 6, transition: 'border-color 150ms' }}
              >
                {appInfo[field] ? (
                  <Image
                    src={appInfo[field] as string}
                    alt={`Logo ${field === 'logoKiri' ? 'kiri' : 'kanan'}`}
                    width={200}
                    height={68}
                    unoptimized
                    style={{ maxHeight: 68, maxWidth: '100%', objectFit: 'contain', width: 'auto', height: 'auto' }}
                  />
                ) : (
                  <>
                    <ImageIcon size={26} style={{ color: 'var(--c-t4)' }} />
                    <span style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)' }}>Klik untuk unggah</span>
                  </>
                )}
              </div>
              <input
                ref={field === 'logoKiri' ? logoKiriRef : logoKananRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => handleLogoUpload(field, e)}
              />
              {appInfo[field] && (
                <button
                  onClick={() => onChange(field, '')}
                  style={{ marginTop: 4, fontSize: 'var(--t-xs)', color: 'var(--c-err)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                >
                  Hapus logo
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <button
          className="btn btn-primary"
          onClick={handleSave}
          disabled={saving}
          style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'var(--t-sm)', width: '100%', justifyContent: 'center' }}
        >
          <Save size={14} />
          {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
        </button>
      </div>
    </div>
  );
}
