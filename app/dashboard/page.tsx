'use client';

import { useState } from 'react';
import Link from 'next/link';
import { LoadError } from '@/components/ui/LoadError';
import { tahunList } from '@/lib/years';
import { ROUTES } from '@/lib/routes';
import { AppShell } from '@/components/layout/AppShell';
import { LockBanner } from '@/components/dhkp/LockBanner';
import { useDHKP } from '@/hooks/useDHKP';
import { useGlobalLock } from '@/hooks/useGlobalLock';
import { formatRupiah } from '@/lib/format';
import { ringkasan, Capaian } from '@/lib/stats';

const CURRENT_YEAR = new Date().getFullYear();
const TAHUN_LIST = tahunList();
const PETUGAS_AWAL = 5;

export default function DashboardPage() {
  const [tahun, setTahun] = useState(CURRENT_YEAR);
  const { records, loading, error, retry } = useDHKP(tahun);
  const lock = useGlobalLock();
  const r = ringkasan(records);

  return (
    <AppShell>
      <LockBanner lock={lock} />

      <div className="flex items-end justify-between gap-3" style={{ marginBottom: 14 }}>
        <div>
          <p style={{ color: 'var(--c-t3)', fontSize: 'var(--t-sm)', fontWeight: 600 }}>Desa Karang Sengon</p>
          <h1 style={{ color: 'var(--c-t1)', fontSize: 'var(--t-xl)', fontWeight: 800 }}>Pelunasan {tahun}</h1>
        </div>
        <select
          aria-label="Tahun"
          className="select-field"
          value={tahun}
          onChange={e => setTahun(Number(e.target.value))}
        >
          {TAHUN_LIST.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {error ? (
        <LoadError error={error} onRetry={retry} />
      ) : loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[210, 92, 180].map(h => <div key={h} className="skeleton" style={{ height: h, borderRadius: 'var(--r-xl)' }} />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2" style={{ gap: 12, alignItems: 'start' }}>
          {records.length === 0 && (
            <div className="card lg:col-span-2" style={{ padding: 16, fontSize: 'var(--t-sm)' }}>
              Belum ada data tahun {tahun}.{' '}
              <Link href={ROUTES.data} style={{ color: 'var(--c-brand-icon)', fontWeight: 700, textDecoration: 'underline' }}>
                Buka Data DHKP
              </Link>{' '}
              untuk menyalin dari tahun sebelumnya atau menambah data.
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Petak pelunasan */}
            <section className="hero" aria-label="Kemajuan pelunasan">
              <div className="flex items-end justify-between gap-3" style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 56, fontWeight: 800, lineHeight: 1 }}>{r.persen}%</div>
                <div style={{ textAlign: 'right', fontSize: 'var(--t-sm)', color: 'var(--c-hero-mute)' }}>
                  <div>{r.lunas.toLocaleString('id-ID')} lunas</div>
                  <div>{r.belum.toLocaleString('id-ID')} belum</div>
                </div>
              </div>
              <div className="parcels" role="img" aria-label={`${r.persen} persen objek pajak sudah lunas`}>
                {Array.from({ length: 100 }, (_, i) => <i key={i} className={i < r.persen ? 'on' : undefined} />)}
              </div>
              <p style={{ fontSize: 'var(--t-xs)', color: 'var(--c-hero-mute)', marginTop: 10 }}>
                Tiap petak = 1% dari {r.total.toLocaleString('id-ID')} objek pajak
              </p>
            </section>

            <div className="grid grid-cols-2" style={{ gap: 12 }}>
              <Uang label="Sudah dibayar" nilai={r.dibayar} warna="var(--c-ok)" />
              <Uang label="Tunggakan" nilai={r.tunggakan} warna="var(--c-err)" />
            </div>
            <Uang label="Total pajak terhutang" nilai={r.totalPajak} warna="var(--c-t1)" />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {r.perPetugas.length > 0 && <PerPetugas daftar={r.perPetugas} />}
            <div className="grid grid-cols-3" style={{ gap: 12 }}>
              <Angka label="Objek pajak" nilai={r.total} />
              <Angka label="Luas tanah" nilai={r.luasTanah} satuan="m²" />
              <Angka label="Luas bangunan" nilai={r.luasBangunan} satuan="m²" />
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function Uang({ label, nilai, warna }: { label: string; nilai: number; warna: string }) {
  return (
    <div className="card" style={{ padding: 16, minWidth: 0 }}>
      <div style={{ fontSize: 'var(--t-xs)', fontWeight: 700, color: 'var(--c-t3)' }}>{label}</div>
      <div style={{ fontSize: 'clamp(16px, 4.8vw, 22px)', fontWeight: 800, color: warna, overflowWrap: 'anywhere' }}>
        {formatRupiah(nilai)}
      </div>
    </div>
  );
}

function Angka({ label, nilai, satuan }: { label: string; nilai: number; satuan?: string }) {
  return (
    <div className="card" style={{ padding: 12, minWidth: 0 }}>
      <div style={{ fontSize: 'clamp(15px, 4.4vw, 20px)', fontWeight: 800, color: 'var(--c-t1)', overflowWrap: 'anywhere' }}>
        {nilai.toLocaleString('id-ID')}{satuan ? ` ${satuan}` : ''}
      </div>
      <div style={{ fontSize: 'var(--t-xs)', fontWeight: 600, color: 'var(--c-t3)' }}>{label}</div>
    </div>
  );
}

function PerPetugas({ daftar }: { daftar: Capaian[] }) {
  const [semua, setSemua] = useState(false);
  const tampil = semua ? daftar : daftar.slice(0, PETUGAS_AWAL);
  return (
    <section className="card" style={{ padding: 16 }}>
      <h2 style={{ fontSize: 'var(--t-base)', fontWeight: 800, color: 'var(--c-t1)' }}>Capaian per petugas</h2>
      {tampil.map(p => (
        <div key={p.nama} style={{ marginTop: 14 }}>
          <div className="flex justify-between gap-3" style={{ fontSize: 'var(--t-sm)', fontWeight: 700, marginBottom: 6 }}>
            <span style={{ color: 'var(--c-t1)', minWidth: 0, overflowWrap: 'anywhere' }}>{p.nama}</span>
            <span style={{ color: 'var(--c-t3)', whiteSpace: 'nowrap' }}>{p.lunas} / {p.total}</span>
          </div>
          <div className="meter"><i style={{ width: `${(p.lunas / p.total) * 100}%` }} /></div>
        </div>
      ))}
      {daftar.length > PETUGAS_AWAL && (
        <button type="button" className="chip" style={{ marginTop: 14 }} onClick={() => setSemua(v => !v)}>
          {semua ? 'Ringkas' : `Tampilkan semua (${daftar.length})`}
        </button>
      )}
    </section>
  );
}
