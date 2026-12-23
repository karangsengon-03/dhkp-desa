'use client';

import { useState, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Plus, Search, Users, ChevronLeft, ChevronRight, CheckCheck, Copy, X } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { useDHKP } from '@/hooks/useDHKP';
import { useGlobalLock } from '@/hooks/useGlobalLock';
import { deleteRecord, copyYear, PartialWriteError } from '@/lib/firestore';
import { savedMessage } from '@/lib/write';
import { tahunList } from '@/lib/years';
import { LoadError } from '@/components/ui/LoadError';
import { DHKPRecord } from '@/types';
import { LockBanner } from '@/components/dhkp/LockBanner';
import { RecordTable } from '@/components/dhkp/RecordTable';
import { RecordCards } from '@/components/dhkp/RecordCards';
import { PageTotals } from '@/components/dhkp/PageTotals';
import { useIsPhone } from '@/hooks/useIsPhone';
import { RecordModal } from '@/components/dhkp/RecordModal';
import { DeleteConfirmModal } from '@/components/dhkp/DeleteConfirmModal';
import { BulkMarkLunasModal } from '@/components/dhkp/BulkMarkLunasModal';
import { useToast } from '@/components/ui/Toast';
import { ColumnToggle, useVisibleCols } from '@/components/dhkp/ColumnToggle';

const CURRENT_YEAR = new Date().getFullYear();
const TAHUN_LIST = tahunList();
const PAGE_SIZE = 20;

type FilterStatus = 'semua' | 'lunas' | 'belum';

export default function DataPage() {
  // useSearchParams membutuhkan batas Suspense
  return (
    <Suspense>
      <DataPageContent />
    </Suspense>
  );
}

function DataPageContent() {
  const { showToast } = useToast();
  const isPhone = useIsPhone();
  // Tautan "Lihat Detail" dari peta blok membawa ?nop=
  const nopParam = useSearchParams().get('nop');

  const [tahun, setTahun] = useState(CURRENT_YEAR);
  const [search, setSearch] = useState(nopParam ?? '');
  const [copying, setCopying] = useState(false);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('semua');
  const [currentPage, setCurrentPage] = useState(1);
  const { visible, toggle: toggleCol, showAll: showAllCols } = useVisibleCols();

  const [modalOpen, setModalOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<DHKPRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DHKPRecord | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Tandai Lunas Massal
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkModalOpen, setBulkModalOpen] = useState(false);

  const { records, loading, error, retry } = useDHKP(tahun);
  const lock = useGlobalLock();
  const isLocked = lock.isLocked;

  const total        = records.length;
  const jumlahLunas  = records.filter(r => r.statusLunas).length;
  const jumlahBelum  = total - jumlahLunas;

  const filtered = useMemo(() => {
    let result = records;
    if (filterStatus === 'lunas') result = result.filter(r => r.statusLunas);
    if (filterStatus === 'belum') result = result.filter(r => !r.statusLunas);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(r =>
        r.namaWajibPajak.toLowerCase().includes(q) ||
        r.nop.toLowerCase().includes(q) ||
        r.nomorInduk.toLowerCase().includes(q)
      );
    }
    return result;
  }, [records, filterStatus, search]);

  const totalPages  = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage    = Math.min(currentPage, totalPages);

  const pageRecords = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const totalPajakPage = pageRecords.reduce((s, r) => s + r.pajakTerhutang, 0);
  // Total s.d. halaman ini = semua record dari halaman 1 hingga akhir halaman saat ini
  const totalPajakAll  = useMemo(() => {
    const endIdx = safePage * PAGE_SIZE;
    return filtered.slice(0, endIdx).reduce((s, r) => s + r.pajakTerhutang, 0);
  }, [filtered, safePage]);


  function handleFilterChange(f: FilterStatus) { setFilterStatus(f); setCurrentPage(1); }
  function handleSearchChange(v: string) { setSearch(v); setCurrentPage(1); }
  function handleTahunChange(y: number) { setTahun(y); setCurrentPage(1); }

  function handleOpenAdd() {
    setEditRecord(null);
    setModalOpen(true);
  }

  function handleOpenEdit(r: DHKPRecord) {
    // Set editRecord dulu, baru buka modal agar useEffect di RecordModal
    // selalu menerima editRecord yang sudah ter-set saat open berubah ke true
    setEditRecord(r);
    setModalOpen(true);
  }

  function handleOpenDelete(r: DHKPRecord) {
    setDeleteTarget(r);
  }

  function handleTahunChangeWithReset(y: number) {
    handleTahunChange(y);
    setSelectionMode(false);
    setSelectedIds(new Set());
  }

  function handleToggleSelectionMode() {
    setSelectionMode(prev => !prev);
    setSelectedIds(new Set());
  }

  function handleToggleSelectRecord(id: string) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function handleBulkMarkDone() {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }

  function handleCloseModal() {
    setModalOpen(false);
    // Reset editRecord setelah animasi tutup (150ms)
    setTimeout(() => setEditRecord(null), 200);
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      const status = await deleteRecord(tahun, deleteTarget);
      showToast(savedMessage(status, 'Data berhasil dihapus'), 'success');
      setDeleteTarget(null);
    } catch {
      showToast('Gagal menghapus data', 'danger');
    } finally {
      setDeleteLoading(false);
    }
  }

  async function handleCopyYear() {
    const dari = tahun - 1;
    if (!window.confirm(
      `Salin daftar wajib pajak tahun ${dari} ke tahun ${tahun}?\n\nStatus lunas, tanggal bayar, dan perubahan pajak dikosongkan.`,
    )) return;
    setCopying(true);
    try {
      const { done, status } = await copyYear(dari, tahun);
      showToast(savedMessage(status, `${done} data disalin ke tahun ${tahun}`), 'success');
    } catch (err) {
      showToast(
        err instanceof PartialWriteError
          ? `Hanya ${err.done} data tersalin. Hubungi pengelola aplikasi sebelum mengulang.`
          : err instanceof Error && !('code' in err) ? err.message : 'Gagal menyalin data',
        'danger',
      );
    } finally {
      setCopying(false);
    }
  }

  return (
    <AppShell>
      {/* Judul dan tahun */}
      <div className="flex items-center justify-between gap-3" style={{ marginBottom: 12 }}>
        <h1 style={{ color: 'var(--c-t1)', fontSize: 'var(--t-xl)', fontWeight: 800 }}>Data wajib pajak</h1>
        <select
          aria-label="Tahun"
          className="select-field"
          value={tahun}
          onChange={e => handleTahunChangeWithReset(Number(e.target.value))}
        >
          {TAHUN_LIST.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {/* Lock Banner */}
      <LockBanner lock={lock} />

      {/* Search */}
      <div className="relative" style={{ marginBottom: 12 }}>
        <Search
          size={18}
          className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
          style={{ color: 'var(--c-t4)' }}
        />
        <input
          className="input-field"
          style={{ paddingLeft: 46, height: 52, borderRadius: 'var(--r-md)' }}
          aria-label="Cari data"
          placeholder="Cari nama, NOP, atau nomor induk…"
          value={search}
          onChange={e => handleSearchChange(e.target.value)}
        />
      </div>

      {/* Saringan status */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 10, overflowX: 'auto' }}>
        {([['semua', 'Semua', total], ['belum', 'Belum lunas', jumlahBelum], ['lunas', 'Lunas', jumlahLunas]] as const).map(([key, label, n]) => (
          <button key={key} type="button" className="chip" aria-pressed={filterStatus === key} onClick={() => handleFilterChange(key)}>
            {label} <span style={{ opacity: 0.75 }}>{n.toLocaleString('id-ID')}</span>
          </button>
        ))}
      </div>

      {/* Aksi, atau bar konteks saat mode seleksi aktif */}
      {!selectionMode ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          <button type="button" className="btn btn-primary" onClick={handleOpenAdd} disabled={isLocked}>
            <Plus size={18} /> Tambah
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleToggleSelectionMode} disabled={isLocked || jumlahBelum === 0}>
            <CheckCheck size={18} /> Tandai Lunas Massal
          </button>
          {!isPhone && <ColumnToggle visible={visible} onToggle={toggleCol} onShowAll={showAllCols} />}
        </div>
      ) : (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap',
          marginBottom: 14, padding: '10px 12px', borderRadius: 'var(--r-md)',
          background: 'var(--c-brand-soft)',
        }}>
          <span style={{ fontSize: 'var(--t-sm)', fontWeight: 700, color: 'var(--c-t1)' }}>
            {selectedIds.size > 0 ? `${selectedIds.size} dicentang` : isPhone ? 'Ketuk kartu untuk memilih' : 'Centang data di tabel'}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setBulkModalOpen(true)} disabled={selectedIds.size === 0}>
              <CheckCheck size={16} /> Tandai Lunas
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleToggleSelectionMode} aria-label="Batal pilih" style={{ width: 'var(--touch)', padding: 0 }}>
              <X size={18} />
            </button>
          </div>
        </div>
      )}

      {/* Table atau skeleton */}
      {error ? (
        <LoadError error={error} onRetry={retry} />
      ) : loading ? (
        <TableSkeleton />
      ) : records.length === 0 ? (
        <EmptyState
          tahun={tahun} isLocked={isLocked} onAdd={handleOpenAdd}
          onCopy={handleCopyYear} copying={copying}
        />
      ) : isPhone ? (
        <>
          <RecordCards
            records={pageRecords}
            tahun={tahun}
            lock={lock}
            onEdit={handleOpenEdit}
            onDelete={handleOpenDelete}
            selectionMode={selectionMode}
            selectedIds={selectedIds}
            onToggleSelect={handleToggleSelectRecord}
          />
          {pageRecords.length > 0 && <PageTotals page={totalPajakPage} running={totalPajakAll} />}
        </>
      ) : (
        <RecordTable
          records={pageRecords}
          tahun={tahun}
          lock={lock}
          onEdit={handleOpenEdit}
          onDelete={handleOpenDelete}
          totalPajakPage={totalPajakPage}
          totalPajakAll={totalPajakAll}
          visible={visible}
          selectionMode={selectionMode}
          selectedIds={selectedIds}
          onToggleSelect={handleToggleSelectRecord}
        />
      )}

      {/* Pagination */}
      {!loading && totalPages > 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 16, gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, flexWrap: 'nowrap' }}>
            <PaginBtn onClick={() => setCurrentPage(1)} disabled={safePage === 1} label="«" />
            <PaginBtn onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={safePage === 1} label={<ChevronLeft size={14} />} />
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter(p => p === 1 || p === totalPages || Math.abs(p - safePage) <= 1)
              .reduce<(number | '...')[]>((acc, p, i, arr) => {
                if (i > 0 && (p as number) - (arr[i - 1] as number) > 1) acc.push('...');
                acc.push(p);
                return acc;
              }, [])
              .map((p, i) =>
                p === '...' ? (
                  <span key={`e${i}`} style={{ padding: '0 4px', color: 'var(--c-t4)', fontSize: 'var(--t-xs)', userSelect: 'none' }}>…</span>
                ) : (
                  <PaginBtn
                    key={p}
                    onClick={() => setCurrentPage(p as number)}
                    active={safePage === p}
                    label={String(p)}
                  />
                )
              )}
            <PaginBtn onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={safePage === totalPages} label={<ChevronRight size={14} />} />
            <PaginBtn onClick={() => setCurrentPage(totalPages)} disabled={safePage === totalPages} label="»" />
          </div>
          <p style={{ color: 'var(--c-t3)', fontSize: 'var(--t-xs)', whiteSpace: 'nowrap', textAlign: 'center' }}>
            Halaman {safePage} dari {totalPages} &bull; {filtered.length} record
          </p>
        </div>
      )}

      {!loading && totalPages <= 1 && filtered.length > 0 && (
        <p className="mt-3 text-right" style={{ color: 'var(--c-t4)', fontSize: 'var(--t-xs)' }}>
          {filtered.length} record
        </p>
      )}

      {/* Modals */}
      <RecordModal
        open={modalOpen}
        tahun={tahun}
        editRecord={editRecord}
        records={records}
        onClose={handleCloseModal}
      />
      <DeleteConfirmModal
        open={deleteTarget !== null}
        namaWajibPajak={deleteTarget?.namaWajibPajak ?? ''}
        loading={deleteLoading}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
      <BulkMarkLunasModal
        open={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        records={records}
        manualSelectedIds={selectedIds}
        tahun={tahun}
        onDone={handleBulkMarkDone}
      />
    </AppShell>
  );
}

/* ── Sub-components ─────────────────────────────────────────────── */

function PaginBtn({ onClick, disabled, active, label }: {
  onClick: () => void; disabled?: boolean; active?: boolean; label: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        minWidth: 44, height: 'var(--touch)',
        padding: '0 8px',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: active ? 'var(--c-brand)' : 'var(--c-surface-2)',
        color: active ? 'var(--c-inv)' : disabled ? 'var(--c-t4)' : 'var(--c-t1)',
        border: `1px solid ${active ? 'var(--c-brand)' : 'var(--c-border)'}`,
        borderRadius: 6,
        fontSize: 13, fontWeight: 600,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.45 : 1,
        flexShrink: 0,
        transition: 'all 120ms',
      }}
    >
      {label}
    </button>
  );
}

function TableSkeleton() {
  return (
    <div className="card overflow-hidden">
      {/* header row */}
      <div
        className="flex gap-3 px-4 py-3"
        style={{ background: 'var(--c-hero)' }}
      >
        {[40, 100, 80, 160, 120, 90, 70, 60, 80, 70, 60, 80, 60].map((w, i) => (
          <div key={i} className="h-3 rounded skeleton flex-shrink-0" style={{ width: w, opacity: 0.3 }} />
        ))}
      </div>
      {/* body rows */}
      {Array.from({ length: 8 }).map((_, i) => (
        <div
          key={i}
          className="flex gap-3 px-4 py-3 border-b"
          style={{
            borderColor: 'var(--c-border)',
            background: i % 2 === 0 ? 'var(--c-surface)' : 'var(--c-surface-2)',
          }}
        >
          {[40, 100, 80, 160, 120, 90, 70, 60, 80, 70, 60, 80, 60].map((w, j) => (
            <div key={j} className="h-3 rounded skeleton flex-shrink-0" style={{ width: w }} />
          ))}
        </div>
      ))}
    </div>
  );
}

function EmptyState({ tahun, isLocked, onAdd, onCopy, copying }: {
  tahun: number; isLocked: boolean; onAdd: () => void; onCopy: () => void; copying: boolean;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
      <div
        className="w-16 h-16 rounded-full flex items-center justify-center"
        style={{ background: 'var(--c-brand-soft)', color: 'var(--c-brand-icon)' }}
      >
        <Users size={28} />
      </div>
      <div className="text-center">
        <p className="font-semibold" style={{ color: 'var(--c-t1)', fontSize: 'var(--t-base)' }}>
          Belum ada data
        </p>
        <p className="mt-1" style={{ color: 'var(--c-t3)', fontSize: 'var(--t-sm)' }}>
          Belum ada data DHKP untuk tahun {tahun}.
        </p>
      </div>
      {!isLocked && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
          <Button variant="primary" onClick={onCopy} loading={copying}>
            <Copy size={15} /> Salin Data Tahun {tahun - 1}
          </Button>
          <Button variant="secondary" onClick={onAdd} disabled={copying}>
            <Plus size={15} /> Tambah Data Pertama
          </Button>
        </div>
      )}
    </div>
  );
}
