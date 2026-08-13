'use client';

import { useState, useMemo } from 'react';
import { Plus, Search, Users, CheckCircle, XCircle, ChevronLeft, ChevronRight, CheckCheck, X } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { useDHKP } from '@/hooks/useDHKP';
import { useGlobalLock } from '@/hooks/useGlobalLock';
import { useAuth } from '@/hooks/useAuth';
import { deleteRecord } from '@/lib/firestore';
import { logChange } from '@/lib/changelog';
import { DHKPRecord } from '@/types';
import { LockBanner } from '@/components/dhkp/LockBanner';
import { RecordTable } from '@/components/dhkp/RecordTable';
import { RecordModal } from '@/components/dhkp/RecordModal';
import { DeleteConfirmModal } from '@/components/dhkp/DeleteConfirmModal';
import { BulkMarkLunasModal } from '@/components/dhkp/BulkMarkLunasModal';
import { useToast } from '@/components/ui/Toast';
import { ColumnToggle, useVisibleCols } from '@/components/dhkp/ColumnToggle';

const CURRENT_YEAR = new Date().getFullYear();
const TAHUN_LIST = Array.from({ length: 5 }, (_, i) => CURRENT_YEAR - i);
const PAGE_SIZE = 20;

type FilterStatus = 'semua' | 'lunas' | 'belum';

export default function DataPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tahun, setTahun] = useState(CURRENT_YEAR);
  const [search, setSearch] = useState('');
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

  const { records, loading } = useDHKP(tahun);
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

  const maxNomor    = records.length > 0 ? Math.max(...records.map(r => r.nomor || 0)) : 0;
  const currentUser = user?.email ?? 'Unknown';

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
      // Catat audit trail SEBELUM menghapus, agar data masih bisa direferensi
      await logChange(
        deleteTarget.id,
        tahun,
        deleteTarget.namaWajibPajak,
        currentUser,
        'Hapus Data',
        deleteTarget.namaWajibPajak,
        'DATA DIHAPUS'
      );
      await deleteRecord(tahun, deleteTarget.id);
      showToast(`Data berhasil dihapus`, 'success');
      setDeleteTarget(null);
    } catch {
      showToast('Gagal menghapus data', 'danger');
    } finally {
      setDeleteLoading(false);
    }
  }

  return (
    <AppShell>
      {/* Judul halaman */}
      <div style={{ marginBottom: 16 }}>
        <h1 className="font-bold" style={{ color: 'var(--c-t1)', fontSize: 'var(--t-xl)' }}>
          Data DHKP
        </h1>
        <p className="mt-0.5" style={{ color: 'var(--c-t3)', fontSize: 'var(--t-sm)' }}>
          Daftar Himpunan Ketetapan Pajak &amp; Pembayaran — Tahun {tahun}
        </p>
      </div>

      {/* Baris 1: Tahun */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <label className="font-medium" style={{ color: 'var(--c-t3)', fontSize: 'var(--t-sm)', whiteSpace: 'nowrap' }}>
          Tahun:
        </label>
        <select
          className="input-field"
          style={{ width: 90, height: 40, flexShrink: 0, boxSizing: 'border-box' }}
          value={tahun}
          onChange={e => handleTahunChangeWithReset(Number(e.target.value))}
        >
          {TAHUN_LIST.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {/* Baris 2: +Tambah dan Kolom — center */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, justifyContent: 'center' }}>
        <button
          onClick={handleOpenAdd}
          disabled={isLocked}
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            height: 40, padding: '0 20px', flexShrink: 0,
            background: 'var(--c-navy)', color: 'var(--c-inv)',
            border: 'none', borderRadius: 'var(--r-md)',
            fontSize: 14, fontWeight: 600, cursor: isLocked ? 'not-allowed' : 'pointer',
            opacity: isLocked ? 0.5 : 1, whiteSpace: 'nowrap',
          }}
        >
          <Plus size={15} /> Tambah
        </button>
        <ColumnToggle visible={visible} onToggle={toggleCol} onShowAll={showAllCols} />
      </div>

      {/* Baris 2b: Tandai Lunas Massal — trigger, atau bar konteks saat mode seleksi aktif */}
      {!selectionMode ? (
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
          <button
            onClick={handleToggleSelectionMode}
            disabled={isLocked || jumlahBelum === 0}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              height: 40, padding: '0 16px',
              background: 'var(--c-surface)', color: 'var(--c-navy)',
              border: '1.5px solid var(--c-navy)', borderRadius: 'var(--r-md)',
              fontSize: 13, fontWeight: 600,
              cursor: (isLocked || jumlahBelum === 0) ? 'not-allowed' : 'pointer',
              opacity: (isLocked || jumlahBelum === 0) ? 0.4 : 1, whiteSpace: 'nowrap',
            }}
          >
            <CheckCheck size={15} /> Tandai Lunas Massal
          </button>
        </div>
      ) : (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
          marginBottom: 10, padding: '8px 12px',
          background: 'var(--c-navy-soft)', borderRadius: 'var(--r-md)',
          border: '1px solid var(--c-navy)', flexWrap: 'wrap',
        }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-navy)' }}>
            {selectedIds.size > 0 ? `${selectedIds.size} dicentang` : 'Centang data di tabel'}
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              onClick={() => setBulkModalOpen(true)}
              disabled={selectedIds.size === 0}
              style={{
                display: 'flex', alignItems: 'center', gap: 4,
                height: 36, padding: '0 12px',
                background: 'var(--c-navy)', color: 'var(--c-inv)',
                border: 'none', borderRadius: 'var(--r-sm)',
                fontSize: 12, fontWeight: 700,
                cursor: selectedIds.size === 0 ? 'not-allowed' : 'pointer',
                opacity: selectedIds.size === 0 ? 0.4 : 1, whiteSpace: 'nowrap',
              }}
            >
              <CheckCheck size={13} /> Tandai Lunas
            </button>
            <button
              onClick={handleToggleSelectionMode}
              aria-label="Batal pilih"
              style={{
                width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: 'transparent', color: 'var(--c-navy)',
                border: '1px solid var(--c-navy)', borderRadius: 'var(--r-sm)', cursor: 'pointer',
              }}
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Baris 3: Semua + Lunas + Belum — center */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 16, justifyContent: 'center', flexWrap: 'nowrap', overflowX: 'auto' }}>
        <FilterBadge
          label="Semua" value={total}
          icon={<Users size={14} />}
          color="var(--c-navy)" bg="var(--c-navy-soft)"
          active={filterStatus === 'semua'} onClick={() => handleFilterChange('semua')}
        />
        <FilterBadge
          label="Lunas" value={jumlahLunas}
          icon={<CheckCircle size={14} />}
          color="var(--c-ok)" bg="var(--c-ok-soft)"
          active={filterStatus === 'lunas'} onClick={() => handleFilterChange('lunas')}
        />
        <FilterBadge
          label="Belum" value={jumlahBelum}
          icon={<XCircle size={14} />}
          color="var(--c-err)" bg="var(--c-err-soft)"
          active={filterStatus === 'belum'} onClick={() => handleFilterChange('belum')}
        />
      </div>

      {/* Lock Banner */}
      <LockBanner lock={lock} />

      {/* Search */}
      <div className="relative mb-4">
        <Search
          size={15}
          className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          style={{ color: 'var(--c-t4)' }}
        />
        <input
          className="input-field pl-9"
          placeholder="Cari nama wajib pajak, NOP, atau nomor induk…"
          value={search}
          onChange={e => handleSearchChange(e.target.value)}
        />
      </div>

      {/* Table atau skeleton */}
      {loading ? (
        <TableSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState tahun={tahun} isLocked={isLocked} onAdd={handleOpenAdd} />
      ) : (
        <RecordTable
          records={pageRecords}
          tahun={tahun}
          lock={lock}
          currentUser={currentUser}
          onEdit={handleOpenEdit}
          onDelete={handleOpenDelete}
          currentPage={safePage}
          pageSize={PAGE_SIZE}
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
        maxNomor={maxNomor}
        currentUser={currentUser}
        onClose={handleCloseModal}
        onSaved={handleCloseModal}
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
        currentUser={currentUser}
        onDone={handleBulkMarkDone}
      />
    </AppShell>
  );
}

/* ── Sub-components ─────────────────────────────────────────────── */

function FilterBadge({ label, value, icon, color, bg, active, onClick }: {
  label: string; value: number; icon: React.ReactNode;
  color: string; bg: string; active: boolean; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 4,
        padding: '0 10px', height: 34, borderRadius: 'var(--r-full)',
        background: active ? color : bg,
        color: active ? 'var(--c-inv)' : color,
        border: `1.5px solid ${color}`,
        fontSize: 12, fontWeight: 700,
        cursor: 'pointer', whiteSpace: 'nowrap',
        transition: 'all 120ms ease', flexShrink: 0,
      }}
    >
      {icon}
      <span>{label}:</span>
      <strong>{value}</strong>
    </button>
  );
}

function PaginBtn({ onClick, disabled, active, label }: {
  onClick: () => void; disabled?: boolean; active?: boolean; label: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        minWidth: 36, height: 36,
        padding: '0 8px',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: active ? 'var(--c-navy)' : 'var(--c-surface-2)',
        color: active ? 'var(--c-inv)' : disabled ? 'var(--c-t4)' : 'var(--c-t1)',
        border: `1px solid ${active ? 'var(--c-navy)' : 'var(--c-border)'}`,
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
        style={{ background: 'var(--c-navy)' }}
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

function EmptyState({ tahun, isLocked, onAdd }: {
  tahun: number; isLocked: boolean; onAdd: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
      <div
        className="w-16 h-16 rounded-full flex items-center justify-center"
        style={{ background: 'var(--c-navy-soft)', color: 'var(--c-navy)' }}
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
        <Button variant="primary" size="sm" onClick={onAdd}>
          <Plus size={15} /> Tambah Data Pertama
        </Button>
      )}
    </div>
  );
}
