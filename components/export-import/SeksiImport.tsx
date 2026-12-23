'use client';

import { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import { Upload, AlertTriangle, CheckCircle } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { applyImport, getDHKP, PartialWriteError } from '@/lib/firestore';
import { savedMessage, WriteStatus } from '@/lib/write';
import { parseSheets, planImport, PlanRow, RawSheet } from '@/lib/importData';
import { FIELD_LABELS, RecordField } from '@/lib/record';
import { tahunList } from '@/lib/years';
import { ImportPreviewModal } from '@/components/dhkp/ImportPreviewModal';

const CURRENT_YEAR = new Date().getFullYear();
const TAHUN_LIST = tahunList();
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export interface ImportPlan {
  rows: PlanRow[];
  columns: RecordField[];
}

function readSheets(buffer: ArrayBuffer): RawSheet[] {
  const wb = XLSX.read(new Uint8Array(buffer), { type: 'array' });
  return wb.SheetNames.map((name) => ({
    name,
    rows: XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '', raw: true }) as unknown[][],
  }));
}

interface SeksiImportProps {
  isLocked: boolean;
}

export function SeksiImport({ isLocked }: SeksiImportProps) {
  const { showToast } = useToast();
  const [tahunImport, setTahunImport] = useState(CURRENT_YEAR);
  const [reading, setReading] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      showToast('Berkas terlalu besar (maksimal 5 MB)', 'warning');
      return;
    }
    setReading(true);
    try {
      let sheets;
      try {
        sheets = parseSheets(readSheets(await file.arrayBuffer()));
      } catch {
        showToast('Gagal membaca berkas. Pastikan format Excel valid.', 'danger');
        return;
      }
      if (sheets.length === 0) {
        showToast('Tidak ditemukan baris judul dengan kolom NOP', 'danger');
        return;
      }

      // Berkas cadangan berisi satu lembar per tahun → tiap lembar ke tahunnya.
      // Selain itu, hanya lembar pertama ke tahun yang dipilih.
      const perTahun = sheets.length > 1 && sheets.every((s) => s.tahun !== null);
      const targets = perTahun
        ? sheets.map((sheet) => ({ sheet, tahun: sheet.tahun! }))
        : [{ sheet: sheets[0], tahun: tahunImport }];

      if (!perTahun && sheets[0].tahun !== null && sheets[0].tahun !== tahunImport &&
        !window.confirm(`Lembar "${sheets[0].name}" tampaknya data tahun ${sheets[0].tahun}, tetapi tahun tujuan ${tahunImport}. Lanjutkan?`)) {
        return;
      }

      const rows: PlanRow[] = [];
      const columns = new Set<RecordField>();
      for (const { sheet, tahun } of targets) {
        rows.push(...planImport(sheet.rows, await getDHKP(tahun), tahun));
        sheet.columns.forEach((c) => columns.add(c));
      }
      setPlan({ rows, columns: [...columns] });
    } catch {
      showToast('Gagal memuat data yang ada. Periksa koneksi.', 'danger');
    } finally {
      setReading(false);
    }
  }

  async function handleConfirmImport() {
    if (!plan) return;
    if (isLocked) { showToast('Data sedang dikunci.', 'danger'); return; }
    const todo = plan.rows.filter((r) => r.action === 'baru' || r.action === 'ubah');
    const tahunan = [...new Set(todo.map((r) => r.tahun))];
    setImportLoading(true);
    setPlan(null);
    setProgress({ done: 0, total: todo.length });

    let selesai = 0;
    let status: WriteStatus = 'synced';
    try {
      for (const tahun of tahunan) {
        const bagian = todo.filter((r) => r.tahun === tahun);
        const result = await applyImport(tahun, bagian, (done) => setProgress({ done: selesai + done, total: todo.length }));
        selesai += result.done;
        if (result.status === 'queued') status = 'queued';
      }
      const baru = todo.filter((r) => r.action === 'baru').length;
      showToast(savedMessage(status, `Impor selesai: ${baru} ditambahkan, ${todo.length - baru} diperbarui`), 'success');
    } catch (error) {
      const sudah = selesai + (error instanceof PartialWriteError ? error.done : 0);
      showToast(`Impor berhenti: ${sudah} dari ${todo.length} tersimpan. Impor ulang berkas yang sama untuk melanjutkan.`, 'danger');
    } finally {
      setImportLoading(false);
      setTimeout(() => setProgress(null), 5000);
    }
  }

  return (
    <>
      <div className="card" style={{ padding: 'var(--s5)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', marginBottom: 'var(--s4)' }}>
          <div style={{ width: 48, height: 48, borderRadius: 'var(--r-md)', background: isLocked ? 'var(--c-t4)' : 'var(--c-ok-solid)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginBottom: 'var(--s3)' }}>
            <Upload size={20} style={{ color: 'var(--c-inv)' }} />
          </div>
          <div style={{ fontWeight: 700, fontSize: 'var(--t-base)', color: 'var(--c-t1)' }}>Import Data DHKP</div>
          <div style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)', marginTop: 4 }}>Unggah file Excel untuk batch import data wajib pajak</div>
        </div>

        {isLocked ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s3)', padding: 'var(--s3) var(--s4)', borderRadius: 'var(--r-md)', background: 'var(--c-err-soft)', border: '1px solid var(--c-err)' }}>
            <AlertTriangle size={16} style={{ color: 'var(--c-err)', flexShrink: 0 }} />
            <span style={{ fontSize: 'var(--t-sm)', color: 'var(--c-err)', fontWeight: 500 }}>
              Data sedang dikunci. Import tidak dapat dilakukan.
            </span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s4)' }}>
            {/* Info format */}
            <div style={{ padding: 'var(--s3) var(--s4)', borderRadius: 'var(--r-md)', background: 'var(--c-bg)', border: '1px solid var(--c-border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 'var(--s2)' }}>
                <CheckCircle size={13} style={{ color: 'var(--c-ok)' }} />
                <span style={{ fontSize: 'var(--t-xs)', fontWeight: 600, color: 'var(--c-t2)' }}>Format kolom yang diterima:</span>
              </div>
              <p style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)', lineHeight: 1.7 }}>
                No · {Object.values(FIELD_LABELS).slice(1).join(' · ')}
              </p>
              <p style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)', marginTop: 'var(--s2)' }}>
                Kolom <strong>NOP</strong> wajib ada. Untuk data yang sudah ada, hanya kolom yang <strong>ada dan terisi</strong> yang diubah.
                Tanggal boleh ditulis 2026-03-15, 15/03/2026, atau 15 Maret 2026. Perubahan ditampilkan dulu sebelum disimpan.
              </p>
            </div>

            {/* Progress bar */}
            {progress && (
              <div role="status" style={{ padding: 'var(--s3) var(--s4)', borderRadius: 'var(--r-md)', background: 'var(--c-brand-soft)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 'var(--t-xs)', color: 'var(--c-brand-icon)', fontWeight: 600 }}>
                  <span>{importLoading ? 'Mengimpor data...' : 'Impor selesai'}</span>
                  <span>{progress.done} dari {progress.total}</span>
                </div>
                <div style={{ background: 'var(--c-border)', borderRadius: 'var(--r-full)', height: 8, overflow: 'hidden' }}>
                  <div style={{ height: 8, background: 'var(--c-brand-mid)', borderRadius: 'var(--r-full)', transition: 'width 200ms ease', width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 100}%` }} />
                </div>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--s3)' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--s2)', justifyContent: 'center' }}>
                <span style={{ fontSize: 'var(--t-sm)', fontWeight: 500, color: 'var(--c-t3)', whiteSpace: 'nowrap' }}>Tahun tujuan:</span>
                <select
                  className="input-field"
                  value={tahunImport}
                  onChange={(e) => setTahunImport(Number(e.target.value))}
                  style={{ width: 110 }}
                >
                  {TAHUN_LIST.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </label>
              <input ref={fileInputRef} type="file" accept=".xlsx,.xls" style={{ display: 'none' }} onChange={handleFileChange} />
              <button
                className="btn btn-primary"
                onClick={() => fileInputRef.current?.click()}
                disabled={importLoading || reading}
                style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'var(--t-sm)', width: '100%', justifyContent: 'center' }}
              >
                <Upload size={14} />
                {reading ? 'Membaca...' : 'Pilih File XLSX'}
              </button>
            </div>
          </div>
        )}
      </div>

      <ImportPreviewModal plan={plan} onClose={() => setPlan(null)} onConfirm={handleConfirmImport} />
    </>
  );
}
