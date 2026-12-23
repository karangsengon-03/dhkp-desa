'use client';

/** Daftar data untuk layar ponsel: satu kartu per wajib pajak, ketuk untuk rincian dan aksi */

import { useState } from 'react';
import { Check, CircleCheck, Clock, Pencil, Trash2, Eye, EyeOff, FileX } from 'lucide-react';
import { DHKPRecord, GlobalLock } from '@/types';
import { formatRupiah, formatTanggal } from '@/lib/format';
import { maskNOP, maskNomorInduk } from '@/lib/masking';
import { useToggleLunas } from '@/hooks/useToggleLunas';

interface Props {
  records: DHKPRecord[];
  tahun: number;
  lock: GlobalLock;
  onEdit: (record: DHKPRecord) => void;
  onDelete: (record: DHKPRecord) => void;
  selectionMode: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
}

function inisial(nama: string): string {
  return nama.trim().split(/\s+/).slice(0, 2).map(k => k[0] ?? '').join('').toUpperCase() || '?';
}

export function RecordCards({ records, tahun, lock, onEdit, onDelete, selectionMode, selectedIds, onToggleSelect }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<string | null>(null);
  const toggleLunas = useToggleLunas(tahun);

  if (records.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--c-t3)' }}>
        <FileX size={32} style={{ margin: '0 auto 12px' }} />
        <p style={{ fontWeight: 700, color: 'var(--c-t1)' }}>Tidak ada hasil</p>
        <p style={{ fontSize: 'var(--t-sm)' }}>Coba ubah filter atau kata kunci pencarian.</p>
      </div>
    );
  }

  return (
    <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
      {records.map(r => {
        const open = !selectionMode && openId === r.id;
        const picked = selectedIds.has(r.id);
        const rev = revealed === r.id;
        const tone = r.statusLunas
          ? { color: 'var(--c-ok)', background: 'var(--c-ok-soft)' }
          : { color: 'var(--c-err)', background: 'var(--c-err-soft)' };
        return (
          <li key={r.id} className="record-card" style={picked ? { borderColor: 'var(--c-brand-icon)', borderWidth: 2 } : undefined}>
            <button
              type="button"
              onClick={() => (selectionMode ? onToggleSelect(r.id) : setOpenId(open ? null : r.id))}
              disabled={selectionMode && r.statusLunas}
              aria-expanded={selectionMode ? undefined : open}
              aria-pressed={selectionMode ? picked : undefined}
              style={{
                display: 'flex', gap: 12, alignItems: 'center', width: '100%', padding: 12, textAlign: 'left',
                background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
                opacity: selectionMode && r.statusLunas ? 0.5 : 1,
              }}
            >
              <span aria-hidden style={{
                width: 46, height: 46, flexShrink: 0, borderRadius: 14, fontWeight: 800, fontSize: 14,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                ...(picked ? { background: 'var(--c-brand)', color: 'var(--c-inv)' } : tone),
              }}>
                {picked ? <Check size={22} /> : inisial(r.namaWajibPajak)}
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 'var(--t-sm)', fontWeight: 800, color: 'var(--c-t1)', overflowWrap: 'anywhere' }}>{r.namaWajibPajak}</span>
                <span style={{ display: 'block', fontSize: 'var(--t-xs)', color: 'var(--c-t3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  No. {r.nomor || '-'} · {r.alamatObjekPajak || '-'}
                </span>
              </span>
              <span style={{ textAlign: 'right', flexShrink: 0 }}>
                <span style={{ display: 'block', fontSize: 'var(--t-sm)', fontWeight: 800, color: 'var(--c-t1)' }}>{formatRupiah(r.pajakTerhutang)}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 'var(--t-xs)', fontWeight: 700, color: tone.color }}>
                  {r.statusLunas ? <CircleCheck size={14} aria-hidden /> : <Clock size={14} aria-hidden />}
                  {r.statusLunas ? 'Lunas' : 'Belum'}
                </span>
              </span>
            </button>

            {open && (
              <div style={{ padding: '0 12px 12px', borderTop: '1px solid var(--c-border)' }}>
                <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 12px', fontSize: 'var(--t-sm)', padding: '12px 0' }}>
                  <Baris label="NOP">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}>
                      <span style={{ overflowWrap: 'anywhere' }}>{rev ? r.nop || '-' : maskNOP(r.nop)}</span>
                      {r.nop && (
                        <button type="button" onClick={() => setRevealed(rev ? null : r.id)}
                          aria-label={rev ? 'Sembunyikan NOP' : 'Tampilkan NOP'}
                          style={{ width: 'var(--touch)', height: 'var(--touch)', margin: '-12px -12px -12px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', color: 'var(--c-t3)', cursor: 'pointer' }}>
                          {rev ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      )}
                    </span>
                  </Baris>
                  <Baris label="No. induk">{rev ? r.nomorInduk || '-' : maskNomorInduk(r.nomorInduk)}</Baris>
                  <Baris label="Alamat">{r.alamatObjekPajak || '-'}</Baris>
                  <Baris label="Luas tanah / bgn">{(r.luasTanah || 0).toLocaleString('id-ID')} / {(r.luasBangunan || 0).toLocaleString('id-ID')} m²</Baris>
                  {r.perubahanPajak !== 0 && <Baris label="Perubahan">{formatRupiah(r.perubahanPajak)}</Baris>}
                  {r.statusLunas && <Baris label="Tanggal bayar">{formatTanggal(r.tanggalBayar)}</Baris>}
                  <Baris label="Dikelola">{r.dikelolaOleh || '-'}</Baris>
                </dl>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className={`btn ${r.statusLunas ? 'btn-ghost' : 'btn-primary'}`} style={{ flex: 1 }}
                    disabled={lock.isLocked} onClick={() => toggleLunas(r, !r.statusLunas)}>
                    {r.statusLunas ? 'Batalkan lunas' : <><Check size={18} aria-hidden /> Tandai lunas</>}
                  </button>
                  <button type="button" className="btn btn-ghost" style={{ width: 'var(--touch)', padding: 0 }}
                    disabled={lock.isLocked} onClick={() => onEdit(r)} aria-label={`Edit data ${r.namaWajibPajak}`}>
                    <Pencil size={18} />
                  </button>
                  <button type="button" className="btn btn-ghost" style={{ width: 'var(--touch)', padding: 0, color: 'var(--c-err)' }}
                    disabled={lock.isLocked} onClick={() => onDelete(r)} aria-label={`Hapus data ${r.namaWajibPajak}`}>
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt style={{ color: 'var(--c-t3)' }}>{label}</dt>
      <dd style={{ color: 'var(--c-t1)', fontWeight: 700, textAlign: 'right', minWidth: 0, overflowWrap: 'anywhere' }}>{children}</dd>
    </>
  );
}
