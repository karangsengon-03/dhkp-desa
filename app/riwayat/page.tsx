'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { QueryDocumentSnapshot } from 'firebase/firestore';
import { LoadError } from '@/components/ui/LoadError';
import { tahunList } from '@/lib/years';
import { AppShell } from '@/components/layout/AppShell';
import { useGlobalLock } from '@/hooks/useGlobalLock';
import { LockBanner } from '@/components/dhkp/LockBanner';
import { getChangelogPage } from '@/lib/changelog';
import { ChangelogEntry } from '@/types';
import { FIELD_LABELS } from '@/lib/record';
import { History, RefreshCw, Search, ChevronDown } from 'lucide-react';
import { formatTimestamp, formatRupiah, formatTanggal } from '@/lib/format';

const YEAR_OPTIONS = tahunList();

/** Log lama menyimpan nama kunci, log baru menyimpan label. Keduanya dikenali. */
const BY_KEY = Object.fromEntries(Object.entries(FIELD_LABELS).map(([k, v]) => [v, k]));

function formatVal(field: string, val: unknown): string {
  if (val === undefined || val === null || val === '') return '—';
  const key = BY_KEY[field] ?? field.replace(/ \(Massal\)$/, '');
  const canonical = BY_KEY[key] ?? key;
  if (canonical === 'statusLunas') {
    return val === true || val === 'true' || val === 'Lunas' ? 'Lunas' : 'Belum Lunas';
  }
  if (canonical === 'pajakTerhutang' || canonical === 'perubahanPajak') {
    const n = Number(val);
    return Number.isNaN(n) ? String(val) : formatRupiah(n);
  }
  if (canonical === 'tanggalBayar') return formatTanggal(String(val));
  return String(val);
}

export default function RiwayatPage() {
  const lock = useGlobalLock();
  const [entries, setEntries] = useState<ChangelogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [tahun, setTahun] = useState(0);
  const [search, setSearch] = useState('');

  const [cursor, setCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(
    () => getChangelogPage()
      .then((page) => { setEntries(page.entries); setCursor(page.cursor); setError(null); })
      .catch((e: Error) => setError(e))
      .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => { load(); }, [load]);

  function fetchData() {
    setLoading(true);
    load();
  }

  async function loadMore() {
    if (!cursor) return;
    setLoadingMore(true);
    try {
      const page = await getChangelogPage(cursor);
      setEntries((prev) => [...prev, ...page.entries]);
      setCursor(page.cursor);
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoadingMore(false);
    }
  }

  const filtered = useMemo(() => {
    return entries
      .filter((e) => {
        if (tahun !== 0 && e.tahun !== tahun) return false;
        if (search) {
          const q = search.toLowerCase();
          return (
            (e.namaWajibPajak || '').toLowerCase().includes(q) ||
            (e.field || '').toLowerCase().includes(q) ||
            (e.editedBy || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const ta = a.editedAt?.seconds ?? 0;
        const tb = b.editedAt?.seconds ?? 0;
        return tb - ta;
      });
  }, [entries, tahun, search]);

  return (
    <AppShell>
      <LockBanner lock={lock} />

      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 mb-5 flex-wrap">
        <div>
          <h1 className="font-bold" style={{ fontSize: 'var(--t-xl)', color: 'var(--c-t1)' }}>
            Riwayat Perubahan
          </h1>
          <p style={{ fontSize: 'var(--t-sm)', color: 'var(--c-t3)', marginTop: 2 }}>
            Log semua perubahan data DHKP
          </p>
        </div>
        <button
          className="btn btn-secondary"
          style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'var(--t-sm)' }}
          onClick={fetchData}
          disabled={loading}
          aria-label="Refresh data riwayat"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-4 mb-6">
        <div style={{ position: 'relative', flex: '1 1 220px', minWidth: 180 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--c-t4)', pointerEvents: 'none' }} />
          <input
            className="input-field"
            style={{ paddingLeft: 32, width: '100%' }}
            placeholder="Cari nama, field, petugas..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Cari riwayat perubahan"
          />
        </div>
        <div style={{ position: 'relative', minWidth: 130 }}>
          <select
            className="input-field"
            style={{ width: '100%', paddingRight: 32, appearance: 'none' }}
            value={tahun}
            onChange={(e) => setTahun(Number(e.target.value))}
            aria-label="Filter tahun"
          >
            <option value={0}>Semua Tahun</option>
            {YEAR_OPTIONS.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <ChevronDown size={14} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--c-t4)', pointerEvents: 'none' }} />
        </div>
      </div>

      {/* Count */}
      {!loading && (
        <div className="mb-3" style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)' }}>
          Menampilkan <strong>{filtered.length}</strong> dari <strong>{entries.length}</strong> riwayat
        </div>
      )}

      {error ? (
        <LoadError error={error} onRetry={fetchData} />
      ) : loading ? (
        <div className="flex justify-center items-center" style={{ padding: 'var(--s12) 0' }}>
          <RefreshCw size={28} className="animate-spin" style={{ color: 'var(--c-brand-icon)' }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 text-center" style={{ padding: 'var(--s12)' }}>
          <History size={40} style={{ color: 'var(--c-t4)' }} />
          <p style={{ fontWeight: 600, color: 'var(--c-t3)', fontSize: 'var(--t-base)' }}>
            {entries.length === 0 ? 'Belum ada riwayat perubahan' : 'Tidak ada hasil sesuai filter'}
          </p>
        </div>
      ) : (
        <div className="card overflow-hidden" style={{ padding: 0 }}>
          <div className="table-wrapper" style={{ borderRadius: 0, border: 'none' }}>
            <table className="dhkp-table">
              <thead>
                <tr>
                  <th style={{ width: 40 }}>No</th>
                  <th style={{ minWidth: 130 }}>Waktu Edit</th>
                  <th style={{ minWidth: 90 }}>Tahun</th>
                  <th style={{ minWidth: 180 }}>Data</th>
                  <th style={{ minWidth: 140 }}>Field</th>
                  <th style={{ minWidth: 150 }}>Nilai Lama</th>
                  <th style={{ minWidth: 150 }}>Nilai Baru</th>
                  <th style={{ minWidth: 120 }}>Diedit Oleh</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((e, i) => (
                  <tr key={e.id ?? i}>
                    <td style={{ textAlign: 'center', color: 'var(--c-t4)' }}>{i + 1}</td>
                    <td style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)', whiteSpace: 'nowrap' }}>
                      {formatTimestamp(e.editedAt)}
                    </td>
                    <td>
                      <span className="badge badge-navy">{e.tahun}</span>
                    </td>
                    <td style={{ fontWeight: 500 }}>{e.namaWajibPajak || '—'}</td>
                    <td>
                      <span className="badge badge-default">
                        {(FIELD_LABELS as Record<string, string>)[e.field] || e.field}
                      </span>
                    </td>
                    <td style={{ color: 'var(--c-err)', fontSize: 'var(--t-xs)' }}>
                      {formatVal(e.field, e.nilaiLama)}
                    </td>
                    <td style={{ color: 'var(--c-ok)', fontSize: 'var(--t-xs)', fontWeight: 600 }}>
                      {formatVal(e.field, e.nilaiBaru)}
                    </td>
                    <td style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)' }}>
                      {e.editedBy || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {cursor && !loading && !error && (
        <div style={{ textAlign: 'center', marginTop: 'var(--s4)' }}>
          <p style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)', marginBottom: 'var(--s2)' }}>
            Pencarian dan filter berlaku untuk riwayat yang sudah dimuat.
          </p>
          <button className="btn btn-secondary" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? 'Memuat...' : 'Muat lebih banyak'}
          </button>
        </div>
      )}
    </AppShell>
  );
}
