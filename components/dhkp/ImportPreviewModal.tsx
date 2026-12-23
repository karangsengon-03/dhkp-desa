'use client';

import { CheckCircle, XCircle } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import type { ImportPlan } from '@/components/export-import/SeksiImport';
import type { ImportAction, PlanRow } from '@/lib/importData';
import { FIELD_LABELS, FieldChange } from '@/lib/record';
import { maskNOP } from '@/lib/masking';

interface ImportPreviewModalProps {
  plan: ImportPlan | null;
  onClose: () => void;
  onConfirm: () => void;
}

const AKSI: Record<ImportAction, { label: string; badge: string }> = {
  ubah:  { label: 'Diubah', badge: 'badge-warn' },
  baru:  { label: 'Baru', badge: 'badge-ok' },
  error: { label: 'Ditolak', badge: 'badge-err' },
  sama:  { label: 'Sama', badge: 'badge-default' },
};
const URUTAN: ImportAction[] = ['error', 'ubah', 'baru', 'sama'];
/** Baris "sama" tidak perlu ditampilkan satu per satu; batasi agar tetap ringan */
const MAX_ROWS = 300;

function nilai(field: FieldChange['field'], v: FieldChange['to']): string {
  if (field === 'statusLunas') return v ? 'Lunas' : 'Belum';
  if (v === '') return 'kosong';
  return typeof v === 'number' ? v.toLocaleString('id-ID') : String(v);
}

function Rincian({ row }: { row: PlanRow }) {
  if (row.action === 'error') return <>{row.errors.join(' · ')}</>;
  if (row.action === 'sama') return <>Tidak ada perubahan</>;
  if (row.action === 'baru') {
    return <>Pajak {(row.data.pajakTerhutang ?? 0).toLocaleString('id-ID')} · {row.data.statusLunas ? 'Lunas' : 'Belum'}</>;
  }
  return (
    <>
      {row.changes.map((c) => (
        <div key={c.field}>
          <strong>{FIELD_LABELS[c.field]}:</strong> {nilai(c.field, c.from)} → {nilai(c.field, c.to)}
        </div>
      ))}
    </>
  );
}

export function ImportPreviewModal({ plan, onClose, onConfirm }: ImportPreviewModalProps) {
  if (!plan) return null;

  const jumlah = (a: ImportAction) => plan.rows.filter((r) => r.action === a).length;
  const akanDisimpan = jumlah('baru') + jumlah('ubah');
  const tahunan = [...new Set(plan.rows.map((r) => r.tahun))];
  const rows = [...plan.rows]
    .sort((a, b) => URUTAN.indexOf(a.action) - URUTAN.indexOf(b.action))
    .slice(0, MAX_ROWS);

  return (
    <Modal open onClose={onClose} title={`Pratinjau Impor — ${tahunan.join(', ')}`} size="full">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s2)', marginBottom: 'var(--s3)' }}>
        {URUTAN.map((a) => (
          <span key={a} className={`badge ${AKSI[a].badge}`}>{jumlah(a)} {AKSI[a].label.toLowerCase()}</span>
        ))}
      </div>
      <p style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)', marginBottom: 'var(--s3)' }}>
        Kolom yang terbaca: {plan.columns.map((c) => FIELD_LABELS[c]).join(', ')}. Kolom lain tidak diubah.
      </p>

      <div style={{ overflowX: 'auto' }}>
        <table className="dhkp-table" style={{ minWidth: 560 }}>
          <thead>
            <tr>
              <th style={{ width: 56 }}>Baris</th>
              <th style={{ minWidth: 160 }}>Nama WP</th>
              <th style={{ minWidth: 120 }}>NOP</th>
              <th style={{ width: 90 }}>Aksi</th>
              <th style={{ minWidth: 200 }}>Rincian</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.tahun}-${r.line}`} style={{ background: r.action === 'error' ? 'var(--c-err-soft)' : undefined }}>
                <td style={{ textAlign: 'center', color: 'var(--c-t3)' }}>{r.line}</td>
                <td>{r.nama || '—'}</td>
                <td style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)' }}>{maskNOP(r.nop)}</td>
                <td><span className={`badge ${AKSI[r.action].badge}`}>{AKSI[r.action].label}</span></td>
                <td style={{ fontSize: 'var(--t-xs)', whiteSpace: 'normal', color: r.action === 'error' ? 'var(--c-err)' : 'var(--c-t2)' }}>
                  <Rincian row={r} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {plan.rows.length > MAX_ROWS && (
        <p style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)', marginTop: 'var(--s2)' }}>
          Menampilkan {MAX_ROWS} dari {plan.rows.length} baris (yang ditolak dan diubah didahulukan).
        </p>
      )}

      <div className="flex gap-3" style={{ marginTop: 'var(--s4)' }}>
        <Button variant="ghost" className="flex-1" onClick={onClose}>
          <XCircle size={15} /> Batal
        </Button>
        <Button variant="primary" className="flex-1" onClick={onConfirm} disabled={akanDisimpan === 0}>
          <CheckCircle size={15} /> Simpan {akanDisimpan} Data
        </Button>
      </div>
    </Modal>
  );
}
