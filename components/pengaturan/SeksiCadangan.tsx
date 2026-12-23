'use client';

import { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { Download, Upload } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { getDHKP } from '@/lib/firestore';
import { appendRecordsSheet } from '@/lib/excel';
import { createBackup, parseBackup, restoreBackup } from '@/lib/backup';
import { semuaTahun } from '@/lib/years';
import { todayISO } from '@/lib/format';

const BUTTON: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 6, fontSize: 'var(--t-sm)', width: '100%', justifyContent: 'center',
};

const BOX: React.CSSProperties = {
  padding: 'var(--s4)', borderRadius: 'var(--r-md)', background: 'var(--c-bg)',
  border: '1px solid var(--c-border)', marginBottom: 'var(--s3)', textAlign: 'center',
};

function unduhJson(nama: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nama;
  a.click();
  URL.revokeObjectURL(url);
}

/** Pesan galat buatan aplikasi ditampilkan apa adanya; galat Firebase diringkas. */
function pesan(error: unknown, fallback: string): string {
  return error instanceof Error && !('code' in error) ? error.message : fallback;
}

export function SeksiCadangan() {
  const { showToast } = useToast();
  const [busy, setBusy] = useState<'excel' | 'json' | 'restore' | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleExcel() {
    setBusy('excel');
    try {
      const wb = XLSX.utils.book_new();
      let total = 0;
      for (const tahun of semuaTahun()) {
        const records = await getDHKP(tahun);
        if (records.length === 0) continue;
        total += records.length;
        appendRecordsSheet(wb, tahun, records);
      }
      if (total === 0) { showToast('Tidak ada data untuk dicadangkan', 'warning'); return; }
      XLSX.writeFile(wb, `BACKUP_DHKP_${todayISO()}.xlsx`);
      showToast(`Cadangan berhasil — ${total} data`, 'success');
    } catch (error) {
      showToast(pesan(error, 'Gagal membuat cadangan'), 'danger');
    } finally {
      setBusy(null);
    }
  }

  async function handleLengkap() {
    setBusy('json');
    try {
      unduhJson(`CADANGAN_LENGKAP_DHKP_${todayISO()}.json`, await createBackup());
      showToast('Cadangan lengkap berhasil diunduh', 'success');
    } catch (error) {
      showToast(pesan(error, 'Gagal membuat cadangan lengkap'), 'danger');
    } finally {
      setBusy(null);
    }
  }

  async function handleRestore(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('restore');
    try {
      const backup = parseBackup(await file.text());
      if (!window.confirm(
        `Pulihkan cadangan tanggal ${backup.exportedAt.slice(0, 10)}?\n\nHanya data yang HILANG yang ditambahkan kembali. Data yang ada sekarang tidak diubah.`,
      )) return;
      const r = await restoreBackup(backup);
      showToast(
        `Dipulihkan: ${r.records} data DHKP, ${r.histori} histori, ${r.entri} entri, ${r.blok} blok, ${r.pins} pin` +
          (r.skippedLocked.length ? `. Dilewati karena terkunci: ${r.skippedLocked.join(', ')}` : ''),
        r.skippedLocked.length ? 'warning' : 'success',
      );
    } catch (error) {
      showToast(pesan(error, 'Pemulihan gagal. Pastikan data tidak sedang dikunci.'), 'danger');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="card" style={{ padding: 'var(--s5)' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', marginBottom: 'var(--s4)' }}>
        <div style={{ width: 48, height: 48, borderRadius: 'var(--r-md)', background: 'var(--c-brand)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginBottom: 'var(--s3)' }}>
          <Download size={20} style={{ color: 'var(--c-inv)' }} />
        </div>
        <div style={{ fontWeight: 700, fontSize: 'var(--t-base)', color: 'var(--c-t1)' }}>Cadangan Data</div>
        <div style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)', marginTop: 4 }}>Simpan salinan data di luar aplikasi secara berkala</div>
      </div>

      <div style={BOX}>
        <div style={{ fontWeight: 600, fontSize: 'var(--t-sm)', color: 'var(--c-t1)', marginBottom: 4 }}>Cadangan Lengkap</div>
        <div style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)', marginBottom: 'var(--s3)' }}>
          Semua tahun, histori tanah, peta blok beserta gambar dan pin, pengaturan, dan riwayat. Bisa dipulihkan.
        </div>
        <button className="btn btn-primary" onClick={handleLengkap} disabled={busy !== null} style={BUTTON}>
          <Download size={14} />
          {busy === 'json' ? 'Memproses...' : 'Unduh Cadangan Lengkap'}
        </button>
      </div>

      <div style={BOX}>
        <div style={{ fontWeight: 600, fontSize: 'var(--t-sm)', color: 'var(--c-t1)', marginBottom: 4 }}>Data DHKP (Excel)</div>
        <div style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t3)', marginBottom: 'var(--s3)' }}>
          Hanya data DHKP, satu lembar per tahun. Untuk dibuka di Excel.
        </div>
        <button className="btn btn-secondary" onClick={handleExcel} disabled={busy !== null} style={BUTTON}>
          <Download size={14} />
          {busy === 'excel' ? 'Memproses...' : 'Unduh Excel Semua Tahun'}
        </button>
      </div>

      <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={handleRestore} />
      <button className="btn btn-ghost" onClick={() => fileRef.current?.click()} disabled={busy !== null} style={BUTTON}>
        <Upload size={14} />
        {busy === 'restore' ? 'Memulihkan...' : 'Pulihkan dari Cadangan Lengkap'}
      </button>
    </div>
  );
}
