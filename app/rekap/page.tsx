'use client';

import { useState, useMemo, useEffect } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { LockBanner } from '@/components/dhkp/LockBanner';
import { PrintRekapHeader } from '@/components/print/PrintRekapHeader';
import { PrintDHKP } from '@/components/print/PrintDHKP';
import { useGlobalLock } from '@/hooks/useGlobalLock';
import { getDHKP, getAppInfo } from '@/lib/firestore';
import { DHKPRecord, AppInfo } from '@/types';
import { formatRupiah } from '@/lib/format';
import {
  Users, CheckCircle, XCircle, Banknote, TrendingUp,
  AlertCircle, Printer, RefreshCw, FileText,
} from 'lucide-react';

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = Array.from({ length: 5 }, (_, i) => CURRENT_YEAR - i);

function ProgressBar({ persen }: { persen: number }) {
  const color = persen >= 75 ? 'var(--c-ok)' : persen >= 40 ? 'var(--c-warn)' : 'var(--c-err)';
  return (
    <div className="w-full rounded-full overflow-hidden" style={{ height: 8, background: 'var(--c-border)' }}>
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${Math.min(100, persen)}%`, background: color }}
      />
    </div>
  );
}

export default function RekapPage() {
  const lock = useGlobalLock();
  const [tahun, setTahun] = useState(CURRENT_YEAR);
  const [records, setRecords] = useState<DHKPRecord[]>([]);
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  // loading di-derive dari perbandingan tahun yang diminta vs tahun data
  // yang sudah selesai di-fetch, bukan useState terpisah yang di-set
  // sinkron di body efek.
  const [loadedTahun, setLoadedTahun] = useState<number | null>(null);
  const loading = loadedTahun !== tahun;
  const [printMode, setPrintMode] = useState<'rekap' | 'dhkp' | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getDHKP(tahun), getAppInfo()]).then(([recs, info]) => {
      if (cancelled) return;
      setRecords(recs);
      setAppInfo(info);
      setLoadedTahun(tahun);
    });
    return () => { cancelled = true; };
  }, [tahun]);

  useEffect(() => {
    if (printMode === null) return;
    const t = setTimeout(() => {
      window.print();
      const onAfter = () => { setPrintMode(null); window.removeEventListener('afterprint', onAfter); };
      window.addEventListener('afterprint', onAfter);
    }, 80);
    return () => clearTimeout(t);
  }, [printMode]);

  const stats = useMemo(() => {
    const total = records.length;
    const lunas = records.filter((r) => r.statusLunas).length;
    const belum = total - lunas;
    const persen = total > 0 ? Math.round((lunas / total) * 100) : 0;
    const totalPajak = records.reduce((s, r) => s + (r.pajakTerhutang || 0), 0);
    const totalBayar = records.filter((r) => r.statusLunas).reduce((s, r) => s + (r.pajakTerhutang || 0), 0);
    return { total, lunas, belum, persen, totalPajak, totalBayar, tunggakan: totalPajak - totalBayar };
  }, [records]);

  const pColor = stats.persen >= 75 ? 'var(--c-ok)' : stats.persen >= 40 ? 'var(--c-warn)' : 'var(--c-err)';
  const isDhkpPrint = printMode === 'dhkp';

  return (
    <AppShell>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
          .card { box-shadow: none !important; border: 1px solid var(--c-border) !important; break-inside: avoid; }
          .dhkp-table thead tr { background: var(--c-navy) !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>

      {isDhkpPrint ? (
        <PrintDHKP records={records} appInfo={appInfo} tahun={tahun} />
      ) : (
        <>
          <LockBanner lock={lock} />

          {/* Semua konten dalam satu flex-col gap-20 — konsisten dengan card lain */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

            {/* Judul halaman — item pertama flex-col, gap ke toolbar = 20px */}
            <div className="no-print">
              <h1 className="font-bold" style={{ fontSize: 'var(--t-xl)', color: 'var(--c-t1)' }}>
                Rekap Lunas
              </h1>
              <p style={{ fontSize: 'var(--t-sm)', color: 'var(--c-t3)', marginTop: 2 }}>
                Statistik pembayaran PBB per tahun
              </p>
            </div>

            {/* Toolbar: tahun + tombol cetak — item kedua flex-col, gap ke stat cards = 20px */}
            <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'nowrap', overflowX: 'auto' }}>
              <span style={{ fontSize: 'var(--t-sm)', color: 'var(--c-t3)', fontWeight: 500, flexShrink: 0 }}>Tahun:</span>
              <select
                className="input-field"
                style={{ width: 90, flexShrink: 0 }}
                value={tahun}
                onChange={(e) => setTahun(Number(e.target.value))}
              >
                {YEAR_OPTIONS.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
              {loading && <RefreshCw size={16} className="animate-spin" style={{ color: 'var(--c-navy-icon)', flexShrink: 0 }} />}
              <div style={{ flex: 1 }} />
              <button
                className="btn btn-secondary"
                style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, flexShrink: 0, whiteSpace: 'nowrap' }}
                onClick={() => setPrintMode('rekap')}
                disabled={loading || records.length === 0}
              >
                <Printer size={14} /> Cetak Rekap
              </button>
              <button
                className="btn btn-primary"
                style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, flexShrink: 0, whiteSpace: 'nowrap' }}
                onClick={() => setPrintMode('dhkp')}
                disabled={loading || records.length === 0}
              >
                <FileText size={14} /> Cetak DHKP
              </button>
            </div>

            <PrintRekapHeader appInfo={appInfo} tahun={tahun} />

          {loading ? (
            <div className="flex justify-center items-center" style={{ padding: 'var(--s12) 0' }}>
              <RefreshCw size={28} className="animate-spin" style={{ color: 'var(--c-navy-icon)' }} />
            </div>
          ) : records.length === 0 ? (
            <div className="card flex flex-col items-center gap-3 text-center" style={{ padding: 'var(--s12)' }}>
              <Users size={40} style={{ color: 'var(--c-t4)' }} />
              <p style={{ fontWeight: 600, color: 'var(--c-t3)', fontSize: 'var(--t-base)' }}>
                Tidak ada data untuk tahun {tahun}
              </p>
            </div>
          ) : (
            /* Semua section dibungkus flex-col gap-4 — SATU sumber kebenaran untuk jarak */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

              {/* Stat Cards — 2 kolom */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 20 }}>
                {[
                  { icon: <Users size={20} />, label: 'Total Wajib Pajak', value: stats.total, sub: `Tahun ${tahun}`, color: 'var(--c-navy-icon)', bg: 'var(--c-navy-soft)' },
                  { icon: <CheckCircle size={20} />, label: 'Sudah Lunas', value: stats.lunas, sub: `${stats.persen}% dari total`, color: 'var(--c-ok)', bg: 'var(--c-ok-soft)' },
                  { icon: <XCircle size={20} />, label: 'Belum Lunas', value: stats.belum, sub: `${100 - stats.persen}% dari total`, color: 'var(--c-err)', bg: 'var(--c-err-soft)' },
                  { icon: <TrendingUp size={20} />, label: 'Persentase Lunas', value: `${stats.persen}%`, sub: stats.persen >= 75 ? 'Target tercapai' : 'Belum mencapai target', color: pColor, bg: stats.persen >= 75 ? 'var(--c-ok-soft)' : stats.persen >= 40 ? 'var(--c-warn-soft)' : 'var(--c-err-soft)' },
                ].map(({ icon, label, value, sub, color, bg }) => (
                  <div key={label} className="stat-card">
                    <div className="stat-icon" style={{ background: bg, color }}>{icon}</div>
                    <div className="stat-value">{value}</div>
                    {sub && <div style={{ fontSize: 'var(--t-xs)', color, fontWeight: 600, marginBottom: 2 }}>{sub}</div>}
                    <div className="stat-label">{label}</div>
                  </div>
                ))}
              </div>

              {/* Progress Bar */}
              <div className="card" style={{ padding: 'var(--s4)' }}>
                <div className="flex items-center justify-between mb-2">
                  <span style={{ fontSize: 'var(--t-sm)', fontWeight: 600, color: 'var(--c-t1)' }}>
                    Progress Pelunasan Tahun {tahun}
                  </span>
                  <span style={{ fontSize: 'var(--t-xs)', fontWeight: 700, color: pColor }}>
                    {stats.persen}%
                  </span>
                </div>
                <ProgressBar persen={stats.persen} />
                <div className="flex justify-between mt-1.5" style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)' }}>
                  <span>{stats.lunas} lunas</span>
                  <span>{stats.belum} belum lunas</span>
                </div>
              </div>

              {/* Finance Cards — 3 baris */}
              {[
                { icon: <Banknote size={18} />, label: 'Total Pajak Terhutang', value: formatRupiah(stats.totalPajak), color: 'var(--c-navy-icon)', bg: 'var(--c-navy-soft)' },
                { icon: <CheckCircle size={18} />, label: 'Total Sudah Dibayar', value: formatRupiah(stats.totalBayar), color: 'var(--c-ok)', bg: 'var(--c-ok-soft)' },
                { icon: <AlertCircle size={18} />, label: 'Total Tunggakan', value: formatRupiah(stats.tunggakan), color: 'var(--c-err)', bg: 'var(--c-err-soft)' },
              ].map(({ icon, label, value, color, bg }) => (
                <div key={label} className="card flex items-center gap-3" style={{ padding: 'var(--s4)' }}>
                  <div style={{ width: 40, height: 40, borderRadius: 'var(--r-md)', background: bg, color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    {icon}
                  </div>
                  <div className="min-w-0">
                    <div style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)', marginBottom: 2 }}>{label}</div>
                    <div style={{ fontSize: 'var(--t-sm)', fontWeight: 700, color, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</div>
                  </div>
                </div>
              ))}

            </div>
          )}

          </div>{/* end flex-col gap-16 outer wrapper */}
        </>
      )}
    </AppShell>
  );
}
