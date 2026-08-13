'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Pencil, Trash2, FileX, Eye, EyeOff } from 'lucide-react';
import { DHKPRecord, GlobalLock } from '@/types';
import { Toggle } from '@/components/ui/Toggle';
import { Checkbox } from '@/components/ui/Checkbox';
import { formatRupiah, formatTanggal, todayISO } from '@/lib/format';
import { maskNOP, maskNomorInduk } from '@/lib/masking';
import { updateRecord } from '@/lib/firestore';
import { logChange } from '@/lib/changelog';
import { useToast } from '@/components/ui/Toast';
import { ColKey } from './ColumnToggle';
import { zIndex } from '@/tokens';

interface RecordTableProps {
  records: DHKPRecord[];
  tahun: number;
  lock: GlobalLock;
  currentUser: string;
  onEdit: (record: DHKPRecord) => void;
  onDelete: (record: DHKPRecord) => void;
  currentPage: number;
  pageSize: number;
  totalPajakPage: number;
  totalPajakAll: number;
  visible: Set<ColKey>;
  /** Mode seleksi aktif — kolom No berubah jadi checkbox (untuk Tandai Lunas Massal) */
  selectionMode?: boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
}

/** Style helper untuk TH — didefinisikan di luar komponen agar tidak jadi "component during render" */
function thStyle(right?: boolean): React.CSSProperties {
  return {
    position: 'relative',
    zIndex: 0,
    background: 'var(--c-navy)',
    color: 'var(--c-inv)',
    fontSize: 'var(--t-xs)', fontWeight: 700,
    textTransform: 'uppercase', letterSpacing: '0.05em',
    height: 44, padding: '0 12px',
    textAlign: right ? 'right' : 'left',
    whiteSpace: 'nowrap',
    /* TIDAK ada borderRight — border transparan menyebabkan celah yang membuat konten tembus */
  };
}

export function RecordTable({
  records, tahun, lock, currentUser,
  onEdit, onDelete, currentPage, pageSize,
  totalPajakPage, totalPajakAll, visible,
  selectionMode = false, selectedIds, onToggleSelect,
}: RecordTableProps) {
  const { showToast } = useToast();
  const noColRef = useRef<HTMLTableCellElement>(null);
  const [noColWidth, setNoColWidth] = useState(52); // fallback 52px

  // Ukur lebar kolom NO secara aktual setelah render
  useEffect(() => {
    if (noColRef.current) {
      setNoColWidth(noColRef.current.getBoundingClientRect().width);
    }
  }, [visible, selectionMode]); // re-measure jika kolom toggle atau mode seleksi berubah
  const isLocked = lock.isLocked;
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());

  // Hanya record BELUM lunas yang bisa dicentang (record lunas tidak ada gunanya ditandai ulang)
  const selectableRecords = records.filter(r => !r.statusLunas);
  const selectedOnPage = selectionMode && selectedIds
    ? selectableRecords.filter(r => selectedIds.has(r.id)).length
    : 0;
  const allOnPageSelected = selectableRecords.length > 0 && selectedOnPage === selectableRecords.length;
  const someOnPageSelected = selectedOnPage > 0 && !allOnPageSelected;

  function handleSelectAllOnPage() {
    if (!onToggleSelect) return;
    if (allOnPageSelected) {
      selectableRecords.forEach(r => onToggleSelect(r.id));
    } else {
      selectableRecords.forEach(r => { if (!selectedIds?.has(r.id)) onToggleSelect(r.id); });
    }
  }

  function toggleReveal(id: string) {
    setRevealedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  async function handleToggleLunas(record: DHKPRecord, checked: boolean) {
    if (isLocked) return;
    try {
      const tanggalBayar = checked ? todayISO() : '';
      await updateRecord(tahun, record.id, { statusLunas: checked, tanggalBayar });
      await logChange(record.id, tahun, record.namaWajibPajak, currentUser, 'Status Lunas', record.statusLunas, checked);
      if (checked) await logChange(record.id, tahun, record.namaWajibPajak, currentUser, 'Tanggal Bayar', record.tanggalBayar ?? '', tanggalBayar);
      showToast(checked ? `${record.namaWajibPajak} ditandai lunas` : `${record.namaWajibPajak} ditandai belum lunas`, 'success');
    } catch {
      showToast('Gagal memperbarui status', 'danger');
    }
  }

  const show = (col: ColKey) => visible.has(col);
  const startIdx = (currentPage - 1) * pageSize;

  if (records.length === 0) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '64px 16px', gap: 16 }}>
        <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--c-navy-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--c-navy-icon)' }}>
          <FileX size={28} />
        </div>
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontWeight: 600, color: 'var(--c-t1)', fontSize: 'var(--t-base)' }}>Tidak ada hasil</p>
          <p style={{ color: 'var(--c-t3)', fontSize: 'var(--t-sm)', marginTop: 4 }}>Coba ubah filter atau kata kunci pencarian.</p>
        </div>
      </div>
    );
  }

  return (
    <>
    <div className="table-wrapper">
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            {/* NO — sticky left + top langsung di th, bukan di thead. Jadi checkbox "pilih semua" saat mode seleksi aktif */}
            <th ref={noColRef} style={{ ...thStyle(), position: 'sticky', top: 0, left: 0, zIndex: 40 }}>
              {selectionMode ? (
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <Checkbox checked={allOnPageSelected} indeterminate={someOnPageSelected} onChange={handleSelectAllOnPage} disabled={selectableRecords.length === 0} />
                </div>
              ) : (
                <span style={{ display: 'flex', justifyContent: 'center' }}>No</span>
              )}
            </th>
            {/* Nama WP — sticky left + top, left = lebar aktual kolom NO */}
            {show('namaWajibPajak') && <th style={{ ...thStyle(), position: 'sticky', top: 0, left: noColWidth, zIndex: 39, minWidth: 140, boxShadow: '4px 0 8px rgba(0,0,0,0.35)' }}>Nama Wajib Pajak</th>}
            {/* Kolom non-sticky — hanya sticky top agar header tetap kelihatan saat scroll vertikal, zIndex rendah */}
            {show('nop')              && <th style={{ ...thStyle(), position: 'sticky', top: 0, zIndex: 1 }}>NOP</th>}
            {show('nomorInduk')       && <th style={{ ...thStyle(), position: 'sticky', top: 0, zIndex: 1 }}>No. Induk</th>}
            {show('alamatObjekPajak') && <th style={{ ...thStyle(), position: 'sticky', top: 0, zIndex: 1 }}>Alamat Objek</th>}
            {show('pajakTerhutang')   && <th style={{ ...thStyle(true), position: 'sticky', top: 0, zIndex: 1 }}>Pajak Terhutang</th>}
            {show('perubahanPajak')   && <th style={{ ...thStyle(true), position: 'sticky', top: 0, zIndex: 1 }}>Perubahan</th>}
            {show('statusLunas')      && <th style={{ ...thStyle(), position: 'sticky', top: 0, zIndex: 1 }}><span style={{ display: 'flex', justifyContent: 'center' }}>Lunas</span></th>}
            {show('tanggalBayar')     && <th style={{ ...thStyle(), position: 'sticky', top: 0, zIndex: 1 }}>Tgl Bayar</th>}
            {show('luasTanah')        && <th style={{ ...thStyle(true), position: 'sticky', top: 0, zIndex: 1 }}>Luas Tanah</th>}
            {show('luasBangunan')     && <th style={{ ...thStyle(true), position: 'sticky', top: 0, zIndex: 1 }}>Luas Bgn</th>}
            {show('dikelolaOleh')     && <th style={{ ...thStyle(), position: 'sticky', top: 0, zIndex: 1 }}>Dikelola</th>}
            <th style={{ ...thStyle(), position: 'sticky', top: 0, zIndex: 1, textAlign: 'center', padding: '0 16px 0 12px' }}>Aksi</th>
          </tr>
        </thead>

        <tbody>
          {records.map((record, idx) => {
            const rev = revealedIds.has(record.id);
            const isLunas = record.statusLunas;
            const rowBg = isLunas ? 'var(--c-ok-soft)' : (idx % 2 === 0 ? 'var(--c-surface)' : 'var(--c-surface-2)');

            return (
              <tr key={record.id} style={{ background: rowBg, borderBottom: '1px solid var(--c-border)' }}>

                {/* No — sticky, zIndex 2. Jadi checkbox per-baris saat mode seleksi aktif */}
                <td style={{ padding: '0 12px', height: 52, textAlign: 'center', fontSize: 14, color: 'var(--c-t3)', fontWeight: 500, whiteSpace: 'nowrap', minWidth: 48, position: 'sticky', left: 0, background: rowBg, zIndex: 2 }}>
                  {selectionMode ? (
                    <div style={{ display: 'flex', justifyContent: 'center' }}>
                      <Checkbox
                        checked={Boolean(selectedIds?.has(record.id))}
                        onChange={() => onToggleSelect?.(record.id)}
                        disabled={isLunas}
                      />
                    </div>
                  ) : (
                    startIdx + idx + 1
                  )}
                </td>

                {/* Nama — sticky, left = lebar aktual kolom NO, zIndex 2 */}
                {show('namaWajibPajak') && (
                  <td style={{ padding: '0 12px', height: 52, minWidth: 140, whiteSpace: 'nowrap', position: 'sticky', left: noColWidth, background: rowBg, zIndex: 2, boxShadow: '3px 0 6px rgba(0,0,0,0.15)' }}>
                    <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--c-t1)' }}>{record.namaWajibPajak}</span>
                  </td>
                )}

                {/* NOP */}
                {show('nop') && (
                  <td style={{ position: 'relative', zIndex: 0, padding: '0 12px', height: 52, fontSize: 13, fontFamily: 'monospace', whiteSpace: 'nowrap', minWidth: 160 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span>{rev ? (record.nop || '-') : maskNOP(record.nop)}</span>
                      {record.nop && (
                        <button type="button" onClick={() => toggleReveal(record.id)}
                          aria-label={rev ? 'Sembunyikan NOP' : 'Tampilkan NOP'}
                          style={{ width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--c-t3)', borderRadius: 4 }}>
                          {rev ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      )}
                    </div>
                  </td>
                )}

                {/* No Induk */}
                {show('nomorInduk') && (
                  <td style={{ position: 'relative', zIndex: 0, padding: '0 12px', height: 52, fontSize: 14, whiteSpace: 'nowrap', color: 'var(--c-t2)', minWidth: 130 }}>
                    {rev ? (record.nomorInduk || '-') : maskNomorInduk(record.nomorInduk)}
                  </td>
                )}

                {/* Alamat */}
                {show('alamatObjekPajak') && (
                  <td style={{ position: 'relative', zIndex: 0, padding: '0 12px', height: 52, maxWidth: 180, minWidth: 140 }}>
                    <span style={{ fontSize: 14, color: 'var(--c-t3)', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={record.alamatObjekPajak}>
                      {record.alamatObjekPajak || '-'}
                    </span>
                  </td>
                )}

                {/* Pajak */}
                {show('pajakTerhutang') && (
                  <td style={{ position: 'relative', zIndex: 0, padding: '0 12px', height: 52, textAlign: 'right', whiteSpace: 'nowrap', minWidth: 140 }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--c-navy-mid)' }}>{formatRupiah(record.pajakTerhutang)}</span>
                  </td>
                )}

                {/* Perubahan */}
                {show('perubahanPajak') && (
                  <td style={{ position: 'relative', zIndex: 0, padding: '0 12px', height: 52, textAlign: 'right', whiteSpace: 'nowrap', minWidth: 120 }}>
                    <span style={{ fontSize: 14, fontWeight: 500, color: record.perubahanPajak > 0 ? 'var(--c-ok)' : record.perubahanPajak < 0 ? 'var(--c-err)' : 'var(--c-t3)' }}>
                      {record.perubahanPajak !== 0 ? formatRupiah(record.perubahanPajak) : '-'}
                    </span>
                  </td>
                )}

                {/* Toggle Lunas */}
                {show('statusLunas') && (
                  <td style={{ position: 'relative', zIndex: 0, padding: '0 12px', height: 52, textAlign: 'center', minWidth: 72 }}>
                    <Toggle checked={record.statusLunas} onChange={v => handleToggleLunas(record, v)} disabled={isLocked} />
                  </td>
                )}

                {/* Tanggal Bayar */}
                {show('tanggalBayar') && (
                  <td style={{ position: 'relative', zIndex: 0, padding: '0 12px', height: 52, fontSize: 14, color: 'var(--c-t3)', whiteSpace: 'nowrap', minWidth: 110 }}>
                    {formatTanggal(record.tanggalBayar)}
                  </td>
                )}

                {/* Luas Tanah */}
                {show('luasTanah') && (
                  <td style={{ position: 'relative', zIndex: 0, padding: '0 12px', height: 52, textAlign: 'right', fontSize: 14, color: 'var(--c-t2)', whiteSpace: 'nowrap', minWidth: 100 }}>
                    {record.luasTanah ? `${record.luasTanah.toLocaleString('id-ID')} m²` : '-'}
                  </td>
                )}

                {/* Luas Bangunan */}
                {show('luasBangunan') && (
                  <td style={{ position: 'relative', zIndex: 0, padding: '0 12px', height: 52, textAlign: 'right', fontSize: 14, color: 'var(--c-t2)', whiteSpace: 'nowrap', minWidth: 100 }}>
                    {record.luasBangunan ? `${record.luasBangunan.toLocaleString('id-ID')} m²` : '-'}
                  </td>
                )}

                {/* Dikelola */}
                {show('dikelolaOleh') && (
                  <td style={{ position: 'relative', zIndex: 0, padding: '0 12px', height: 52, fontSize: 14, color: 'var(--c-t3)', whiteSpace: 'nowrap', minWidth: 110 }}>
                    {record.dikelolaOleh || '-'}
                  </td>
                )}

                {/* Aksi */}
                <td style={{ position: 'relative', zIndex: 0, padding: '0 12px 0 8px', height: 52, borderLeft: '1px solid var(--c-border)', minWidth: 116 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                    <button
                      onClick={() => onEdit(record)}
                      disabled={isLocked}
                      aria-label={`Edit data ${record.namaWajibPajak}`}
                      style={{ width: 44, height: 44, borderRadius: 6, border: 'none', cursor: isLocked ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--c-navy-soft)', color: 'var(--c-navy-icon)', opacity: isLocked ? 0.35 : 1 }}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      onClick={() => onDelete(record)}
                      disabled={isLocked}
                      aria-label={`Hapus data ${record.namaWajibPajak}`}
                      style={{ width: 44, height: 44, borderRadius: 6, border: 'none', cursor: isLocked ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--c-err-soft)', color: 'var(--c-err)', opacity: isLocked ? 0.35 : 1 }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>

    {/* Total rows di luar table-wrapper — selalu terlihat, tidak bisa di-scroll */}
    <div style={{ borderTop: '2px solid var(--c-border-md)' }}>
      {/* Baris 1 — Total halaman ini */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 16px', background: 'var(--c-navy-soft)',
      }}>
        <span style={{ fontSize: 'var(--t-xs)', fontWeight: 600, color: 'var(--c-t2)' }}>
          Total Halaman Ini
        </span>
        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--c-navy-icon)', whiteSpace: 'nowrap' }}>
          {formatRupiah(totalPajakPage)}
        </span>
      </div>
      {/* Baris 2 — Total s.d. halaman ini */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 16px', background: 'var(--c-navy)',
        borderTop: '1px solid rgba(255,255,255,0.08)',
      }}>
        <span style={{ fontSize: 'var(--t-xs)', fontWeight: 700, color: 'var(--c-inv)' }}>
          Total s.d. Halaman Ini
        </span>
        <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--c-gold)', whiteSpace: 'nowrap' }}>
          {formatRupiah(totalPajakAll)}
        </span>
      </div>
    </div>
  </> 
  );
}
