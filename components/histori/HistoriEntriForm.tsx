'use client';

/**
 * components/histori/HistoriEntriForm.tsx
 * Modal form untuk tambah / edit satu entri histori kepemilikan.
 */

import { useState, useRef } from 'react';
import { useDialog } from '@/hooks/useDialog';
import { formatAngka, parseAngka, parseDesimal } from '@/lib/parse';
import { X } from 'lucide-react';
import { HistoriEntri, StatusPengelola, JenisPeralihan, SatuanLuas } from '@/types';
import { zIndex } from '@/tokens';

const STATUS_OPTIONS: StatusPengelola[] = ['Pemilik', 'Penyewa', 'Gadai', 'Penggarap'];
const JENIS_OPTIONS: JenisPeralihan[]   = [
  'Jual Beli', 'Waris', 'Hibah', 'Gadai', 'Sewa',
  'Pemecahan', 'Penggabungan', 'Pembebasan', 'Lainnya',
];
const SATUAN_OPTIONS: SatuanLuas[] = ['ha', 'm2'];

interface HistoriEntriFormProps {
  mode: 'add' | 'edit';
  initial?: HistoriEntri;
  urutanBerikutnya: number;
  onSave: (data: Omit<HistoriEntri, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDelete?: () => Promise<void>;
  onClose: () => void;
  editedBy: string;
}

const EMPTY: Omit<HistoriEntri, 'id' | 'createdAt' | 'updatedAt'> = {
  urutan: 1,
  namaPemilik: '',
  namaWajibPajak: '',
  namaPengelola: '',
  statusPengelola: 'Pemilik',
  tahunMulai: '',
  tahunBerakhir: '',
  luas: { nilai: 0, satuan: 'ha' },
  peralihan: { jenis: 'Jual Beli', dariNama: '', kepadaNama: '', catatan: '' },
  editedBy: '',
};

function FormRow({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label style={{ display: 'block', marginBottom: 14 }}>
      <span style={{ display: 'block', fontSize: 15, fontWeight: 600, color: 'var(--c-t3)', marginBottom: 6 }}>
        {label}{required && <span style={{ color: 'var(--c-err)', marginLeft: 4 }}>*</span>}
      </span>
      {children}
    </label>
  );
}

const inputStyle: React.CSSProperties = {
  width: '100%', height: 44, padding: '0 12px', fontSize: 15,
  border: '1px solid var(--c-border)', borderRadius: 8,
  background: 'var(--c-surface-2)', color: 'var(--c-t1)', boxSizing: 'border-box',
};
const selectStyle: React.CSSProperties = { ...inputStyle, cursor: 'pointer' };

export function HistoriEntriForm({
  mode, initial, urutanBerikutnya,
  onSave, onDelete, onClose, editedBy,
}: HistoriEntriFormProps) {
  const [form, setForm] = useState<Omit<HistoriEntri, 'id' | 'createdAt' | 'updatedAt'>>(
    initial
      ? { ...initial }
      : { ...EMPTY, urutan: urutanBerikutnya, editedBy }
  );
  const [saving,   setSaving]   = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error,    setError]    = useState('');
  // Disimpan sebagai teks agar "0,25" bisa diketik utuh
  const [luasText, setLuasText] = useState(() => (initial?.luas?.nilai ? String(initial.luas.nilai).replace('.', ',') : ''));
  const panelRef = useRef<HTMLDivElement>(null);
  useDialog(panelRef, onClose);

  function set<K extends keyof typeof form>(key: K, val: typeof form[K]) {
    setForm((p) => ({ ...p, [key]: val }));
  }

  function setPeralihan<K extends keyof typeof form.peralihan>(key: K, val: typeof form.peralihan[K]) {
    setForm((p) => ({ ...p, peralihan: { ...p.peralihan, [key]: val } }));
  }

  /** Hektar selalu desimal; meter persegi mengikuti format angka Indonesia */
  function bacaLuas(teks: string, satuan: SatuanLuas) {
    return satuan === 'ha' ? parseDesimal(teks) : parseAngka(teks);
  }

  function setLuas(teks: string, satuan: SatuanLuas) {
    setLuasText(teks);
    const p = bacaLuas(teks, satuan);
    setForm((f) => ({ ...f, luas: { satuan, nilai: p.kind === 'ok' ? p.value : 0 } }));
  }

  // Saat pilih "Pemilik" sebagai status, sinkronkan namaPengelola = namaPemilik
  function handleStatusChange(val: StatusPengelola) {
    set('statusPengelola', val);
    if (val === 'Pemilik' && !form.namaPengelola) {
      set('namaPengelola', form.namaPemilik);
    }
  }

  async function handleSave() {
    if (!form.namaPemilik.trim())   { setError('Nama pemilik wajib diisi.'); return; }
    if (!form.namaPengelola.trim()) { setError('Nama pengelola wajib diisi.'); return; }
    if (!form.tahunMulai.trim())    { setError('Tahun mulai wajib diisi.'); return; }
    if (bacaLuas(luasText, form.luas.satuan).kind === 'invalid') {
      setError('Nilai luas tidak terbaca. Contoh: 0,25 (ha) atau 2.500 (m²).');
      return;
    }
    setSaving(true); setError('');
    try {
      await onSave({ ...form, editedBy });
      onClose();
    } catch {
      setError('Gagal menyimpan entri. Coba lagi.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!onDelete) return;
    if (!window.confirm('Hapus entri ini? Aksi tidak bisa dibatalkan.')) return;
    setDeleting(true);
    try { await onDelete(); onClose(); }
    catch { setError('Gagal menghapus.'); setDeleting(false); }
  }

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: zIndex.overlay, background: 'rgba(0,0,0,0.40)' }} />
      <div
        ref={panelRef} tabIndex={-1}
        role="dialog" aria-modal="true"
        aria-label={mode === 'add' ? 'Tambah entri histori' : 'Edit entri histori'}
        className="animate-modal-in"
        style={{
          position: 'fixed', bottom: 0, left: 0, right: 0,
          zIndex: zIndex.modal,
          background: 'var(--c-surface)',
          borderRadius: 'var(--r-lg) var(--r-lg) 0 0',
          boxShadow: 'var(--sh-lg)',
          maxHeight: '90dvh',
          display: 'flex', flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px 12px', borderBottom: '1px solid var(--c-border)', flexShrink: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--c-t1)' }}>
            {mode === 'add' ? 'Tambah Entri Histori' : 'Edit Entri Histori'}
          </div>
          <button onClick={onClose} aria-label="Tutup" style={{ width: 'var(--touch)', height: 'var(--touch)', borderRadius: 8, background: 'var(--c-surface-2)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--c-t2)', cursor: 'pointer' }}>
            <X size={16} />
          </button>
        </div>

        {/* Form scroll */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>

          {/* Seksi: Kepemilikan */}
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--c-t4)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 12 }}>
            Kepemilikan
          </div>

          <FormRow label="Nama Pemilik Sah" required>
            <input style={inputStyle} value={form.namaPemilik} placeholder="Nama pemilik hak atas tanah"
              onChange={(e) => set('namaPemilik', e.target.value)} />
          </FormRow>

          <FormRow label="Nama di SPPT / DHKP">
            <input style={inputStyle} value={form.namaWajibPajak} placeholder="Kosongkan jika sama dengan nama pemilik"
              onChange={(e) => set('namaWajibPajak', e.target.value)} />
          </FormRow>

          <FormRow label="Status Pengelolaan" required>
            <select style={selectStyle} value={form.statusPengelola} onChange={(e) => handleStatusChange(e.target.value as StatusPengelola)}>
              {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </FormRow>

          <FormRow label="Nama Pengelola Aktual" required>
            <input style={inputStyle} value={form.namaPengelola}
              placeholder={form.statusPengelola === 'Pemilik' ? 'Dikelola sendiri oleh pemilik' : 'Nama penyewa / penggadai / penggarap'}
              onChange={(e) => set('namaPengelola', e.target.value)} />
            {form.statusPengelola === 'Pemilik' && (
              <button
                type="button"
                onClick={(e) => { e.preventDefault(); set('namaPengelola', form.namaPemilik); }}
                style={{ marginTop: 6, fontSize: 12, color: 'var(--c-brand-icon)', background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontWeight: 600 }}
              >
                ← Salin dari nama pemilik
              </button>
            )}
          </FormRow>

          {/* Seksi: Periode */}
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--c-t4)', letterSpacing: '0.06em', textTransform: 'uppercase', margin: '20px 0 12px' }}>
            Periode
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
            <FormRow label="Tahun Mulai" required>
              <input style={inputStyle} type="text" inputMode="numeric" maxLength={4} placeholder="cth: 1985"
                value={form.tahunMulai} onChange={(e) => set('tahunMulai', e.target.value)} />
            </FormRow>
            <FormRow label="Tahun Berakhir">
              <input style={inputStyle} type="text" inputMode="numeric" maxLength={4} placeholder="Kosong = saat ini"
                value={form.tahunBerakhir} onChange={(e) => set('tahunBerakhir', e.target.value)} />
            </FormRow>
          </div>

          {/* Seksi: Luas */}
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--c-t4)', letterSpacing: '0.06em', textTransform: 'uppercase', margin: '20px 0 12px' }}>
            Luas Pada Periode Ini
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10, marginBottom: 14 }}>
            <FormRow label="Nilai Luas">
              <input style={inputStyle} inputMode="decimal" aria-label="Nilai luas"
                placeholder={form.luas.satuan === 'ha' ? '0,25' : '2.500'}
                value={luasText} onChange={(e) => setLuas(e.target.value, form.luas.satuan)} />
            </FormRow>
            <FormRow label="Satuan">
              <select style={{ ...selectStyle, width: 80 }} value={form.luas.satuan} aria-label="Satuan luas" onChange={(e) => {
                const satuan = e.target.value as SatuanLuas;
                setLuas(satuan === 'm2' ? formatAngka(form.luas.nilai || null) : luasText, satuan);
              }}>
                {SATUAN_OPTIONS.map((s) => <option key={s} value={s}>{s === 'm2' ? 'm²' : s}</option>)}
              </select>
            </FormRow>
          </div>

          {/* Konversi otomatis */}
          {form.luas.nilai > 0 && (
            <div style={{ padding: '8px 12px', background: 'var(--c-brand-soft)', borderRadius: 8, fontSize: 13, color: 'var(--c-brand-icon)', marginBottom: 14 }}>
              {form.luas.satuan === 'ha'
                ? `≈ ${(form.luas.nilai * 10000).toLocaleString('id')} m²`
                : `≈ ${(form.luas.nilai / 10000).toFixed(4)} ha`}
            </div>
          )}

          {/* Seksi: Peralihan */}
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--c-t4)', letterSpacing: '0.06em', textTransform: 'uppercase', margin: '20px 0 12px' }}>
            Peralihan Hak
          </div>

          <FormRow label="Jenis Peralihan" required>
            <select style={selectStyle} value={form.peralihan.jenis} onChange={(e) => setPeralihan('jenis', e.target.value as JenisPeralihan)}>
              {JENIS_OPTIONS.map((j) => <option key={j} value={j}>{j}</option>)}
            </select>
          </FormRow>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="Dari (pihak asal)">
              <input style={inputStyle} value={form.peralihan.dariNama} placeholder="Nama pihak yang menyerahkan"
                onChange={(e) => setPeralihan('dariNama', e.target.value)} />
            </FormRow>
            <FormRow label="Kepada (pihak penerima)">
              <input style={inputStyle} value={form.peralihan.kepadaNama} placeholder="Nama pihak yang menerima"
                onChange={(e) => setPeralihan('kepadaNama', e.target.value)} />
            </FormRow>
          </div>

          <FormRow label="Keterangan Tambahan">
            <textarea
              value={form.peralihan.catatan}
              onChange={(e) => setPeralihan('catatan', e.target.value)}
              placeholder="Misal: dibeli seharga Rp 2.000.000, disaksikan Kepala Dusun Krajan pada tahun 1992. Tertulis di Letter C halaman 34."
              rows={4}
              style={{
                width: '100%', padding: '10px 12px', fontSize: 14, lineHeight: 1.6,
                border: '1px solid var(--c-border)', borderRadius: 8,
                background: 'var(--c-surface-2)', color: 'var(--c-t1)',
                resize: 'vertical', boxSizing: 'border-box', minHeight: 100,
              }}
            />
          </FormRow>

          {error && (
            <div style={{ padding: '8px 12px', background: 'var(--c-err-soft)', borderRadius: 8, color: 'var(--c-err)', fontSize: 13, marginBottom: 8 }}>
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: '12px 20px 20px', borderTop: '1px solid var(--c-border)', display: 'flex', gap: 10, flexShrink: 0 }}>
          {mode === 'edit' && onDelete && (
            <button onClick={handleDelete} disabled={deleting} style={{ height: 44, padding: '0 16px', borderRadius: 'var(--r-sm)', background: 'var(--c-err-soft)', border: 'none', color: 'var(--c-err)', fontSize: 14, fontWeight: 600, cursor: deleting ? 'not-allowed' : 'pointer', opacity: deleting ? 0.6 : 1 }}>
              Hapus
            </button>
          )}
          <button onClick={onClose} style={{ flex: 1, height: 44, borderRadius: 'var(--r-sm)', background: 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: 'var(--c-t2)', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>Batal</button>
          <button onClick={handleSave} disabled={saving} style={{ flex: 2, height: 44, borderRadius: 'var(--r-sm)', background: 'var(--c-brand)', border: 'none', color: 'var(--c-inv)', fontSize: 14, fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.7 : 1 }}>
            {saving ? 'Menyimpan...' : 'Simpan Entri'}
          </button>
        </div>
      </div>
    </>
  );
}
