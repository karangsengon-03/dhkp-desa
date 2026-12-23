'use client';

/**
 * components/peta-blok/PinForm.tsx
 * Modal form untuk tambah / edit pin di peta blok.
 * Koordinat (xPct, yPct) sudah dikirim dari parent saat tap pada gambar.
 */

import { useState, useRef } from 'react';
import { useDialog } from '@/hooks/useDialog';
import { X, Plus, Minus, Search } from 'lucide-react';
import { PetaPin, DHKPRecord } from '@/types';
import { zIndex } from '@/tokens';

interface PinFormProps {
  mode: 'add' | 'edit';
  initialPin?: PetaPin;
  xPct?: number;        // koordinat klik (hanya mode add)
  yPct?: number;
  allRecords: DHKPRecord[];
  onSave: (data: Omit<PetaPin, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDelete?: () => Promise<void>;
  onClose: () => void;
  createdBy: string;
}

export function PinForm({
  mode, initialPin, xPct = 0, yPct = 0,
  allRecords, onSave, onDelete, onClose, createdBy,
}: PinFormProps) {
  const [angka,    setAngka]    = useState(initialPin?.angkaPeta ?? 1);
  const [nops,     setNops]     = useState<string[]>(initialPin?.nops ?? []);
  const [catatan,  setCatatan]  = useState(initialPin?.catatan ?? '');
  const [search,   setSearch]   = useState('');
  const [saving,   setSaving]   = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error,    setError]    = useState('');
  const panelRef = useRef<HTMLDivElement>(null);
  useDialog(panelRef, onClose);

  // Filter records untuk pencarian
  const filtered = allRecords.filter((r) => {
    const q = search.toLowerCase();
    return (
      r.namaWajibPajak.toLowerCase().includes(q) ||
      r.nop.includes(q) ||
      String(r.nomor).includes(q)
    );
  }).slice(0, 20);

  function toggleNop(nop: string) {
    setNops((prev) =>
      prev.includes(nop) ? prev.filter((n) => n !== nop) : [...prev, nop]
    );
  }

  async function handleSave() {
    if (angka < 1) { setError('Nomor angka harus minimal 1.'); return; }
    setSaving(true);
    setError('');
    try {
      await onSave({
        xPct: initialPin?.xPct ?? xPct,
        yPct: initialPin?.yPct ?? yPct,
        angkaPeta: angka,
        nops,
        catatan: catatan.trim(),
        createdBy,
      });
      onClose();
    } catch {
      setError('Gagal menyimpan pin. Coba lagi.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!onDelete) return;
    if (!window.confirm(`Hapus pin nomor ${angka}? Aksi ini tidak bisa dibatalkan.`)) return;
    setDeleting(true);
    try {
      await onDelete();
      onClose();
    } catch {
      setError('Gagal menghapus pin. Coba lagi.');
      setDeleting(false);
    }
  }

  return (
    <>
      <div
        onClick={onClose}
        style={{ position: 'fixed', inset: 0, zIndex: zIndex.overlay, background: 'rgba(0,0,0,0.40)' }}
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'add' ? 'Tambah pin baru' : 'Edit pin'}
        className="animate-modal-in"
        style={{
          position: 'fixed', bottom: 0, left: 0, right: 0,
          zIndex: zIndex.modal,
          background: 'var(--c-surface)',
          borderRadius: 'var(--r-lg) var(--r-lg) 0 0',
          boxShadow: 'var(--sh-lg)',
          maxHeight: '85dvh',
          display: 'flex', flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '16px 20px 12px',
          borderBottom: '1px solid var(--c-border)',
          flexShrink: 0,
        }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--c-t1)' }}>
            {mode === 'add' ? 'Tambah Pin Baru' : 'Edit Pin'}
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup form"
            style={{
              width: 'var(--touch)', height: 'var(--touch)', borderRadius: 8,
              background: 'var(--c-surface-2)', border: 'none',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--c-t2)', cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Body scroll */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>

          {/* Angka di peta */}
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 15, fontWeight: 600, color: 'var(--c-t3)', marginBottom: 8 }}>
              Angka di Peta
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                onClick={() => setAngka((v) => Math.max(1, v - 1))}
                aria-label="Kurangi"
                style={{
                  width: 'var(--touch)', height: 'var(--touch)', borderRadius: 8,
                  background: 'var(--c-surface-2)', border: '1px solid var(--c-border)',
                  color: 'var(--c-t1)', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                <Minus size={16} />
              </button>
              <input
                type="number"
                aria-label="Angka di peta"
                min={1}
                value={angka}
                onChange={(e) => setAngka(Math.max(1, parseInt(e.target.value) || 1))}
                style={{
                  width: 80, height: 'var(--touch)', textAlign: 'center',
                  fontSize: 18, fontWeight: 700,
                  border: '1px solid var(--c-border)', borderRadius: 8,
                  background: 'var(--c-surface-2)', color: 'var(--c-t1)',
                }}
              />
              <button
                onClick={() => setAngka((v) => v + 1)}
                aria-label="Tambah"
                style={{
                  width: 'var(--touch)', height: 'var(--touch)', borderRadius: 8,
                  background: 'var(--c-surface-2)', border: '1px solid var(--c-border)',
                  color: 'var(--c-t1)', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                <Plus size={16} />
              </button>
            </div>
          </div>

          {/* Pilih record DHKP */}
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 15, fontWeight: 600, color: 'var(--c-t3)', marginBottom: 8 }}>
              Hubungkan ke Data DHKP
              <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--c-t4)', marginLeft: 6 }}>
                ({nops.length} dipilih)
              </span>
            </label>
            {/* Search */}
            <div style={{ position: 'relative', marginBottom: 8 }}>
              <Search size={15} style={{
                position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                color: 'var(--c-t4)', pointerEvents: 'none',
              }} />
              <input
                type="text"
                aria-label="Cari data DHKP"
                placeholder="Cari nama, NOP, atau nomor urut..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  width: '100%', height: 40, paddingLeft: 36, paddingRight: 12,
                  fontSize: 14, border: '1px solid var(--c-border)', borderRadius: 8,
                  background: 'var(--c-surface-2)', color: 'var(--c-t1)',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {/* NOP yang sudah dipilih (chip) */}
            {nops.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {nops.map((nop) => {
                  const rec = allRecords.find((r) => r.nop === nop);
                  return (
                    <button
                      key={nop}
                      onClick={() => toggleNop(nop)}
                      title="Klik untuk hapus"
                      style={{
                        padding: '4px 10px', borderRadius: 20,
                        background: 'var(--c-brand)', color: 'var(--c-inv)',
                        fontSize: 12, fontWeight: 600, border: 'none', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: 6,
                      }}
                    >
                      {rec ? `${rec.nomor}. ${rec.namaWajibPajak}` : nop}
                      <X size={11} />
                    </button>
                  );
                })}
              </div>
            )}

            {/* Daftar record hasil pencarian */}
            <div style={{
              border: '1px solid var(--c-border)', borderRadius: 8,
              maxHeight: 220, overflowY: 'auto',
            }}>
              {filtered.length === 0 ? (
                <div style={{ padding: '16px', textAlign: 'center', color: 'var(--c-t4)', fontSize: 13 }}>
                  Tidak ada data ditemukan
                </div>
              ) : (
                filtered.map((rec) => {
                  const selected = nops.includes(rec.nop);
                  return (
                    <button
                      key={rec.id}
                      onClick={() => toggleNop(rec.nop)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 10,
                        width: '100%', padding: '10px 12px',
                        background: selected ? 'var(--c-brand-soft)' : 'transparent',
                        border: 'none', borderBottom: '1px solid var(--c-border)',
                        cursor: 'pointer', textAlign: 'left',
                      }}
                    >
                      <div style={{
                        width: 20, height: 20, borderRadius: 4, flexShrink: 0,
                        border: `2px solid ${selected ? 'var(--c-brand)' : 'var(--c-border-md)'}`,
                        background: selected ? 'var(--c-brand)' : 'transparent',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        {selected && <div style={{ width: 8, height: 8, borderRadius: 2, background: 'var(--c-inv)' }} />}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--c-t1)' }}>
                          {rec.nomor}. {rec.namaWajibPajak}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--c-t4)', fontFamily: 'var(--font-mono)' }}>
                          {rec.nop}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Catatan opsional */}
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 15, fontWeight: 600, color: 'var(--c-t3)', marginBottom: 8 }}>
              Catatan <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--c-t4)' }}>(opsional)</span>
            </label>
            <textarea
              aria-label="Catatan pin"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Misal: tanah belum dipecah, masih satu persil..."
              rows={2}
              style={{
                width: '100%', padding: '10px 12px',
                fontSize: 14, lineHeight: 1.5,
                border: '1px solid var(--c-border)', borderRadius: 8,
                background: 'var(--c-surface-2)', color: 'var(--c-t1)',
                resize: 'none', boxSizing: 'border-box',
              }}
            />
          </div>

          {error && (
            <div style={{ padding: '8px 12px', background: 'var(--c-err-soft)', borderRadius: 8, color: 'var(--c-err)', fontSize: 13, marginBottom: 12 }}>
              {error}
            </div>
          )}
        </div>

        {/* Footer aksi */}
        <div style={{
          padding: '12px 20px 20px', borderTop: '1px solid var(--c-border)',
          display: 'flex', gap: 10, flexShrink: 0,
        }}>
          {mode === 'edit' && onDelete && (
            <button
              onClick={handleDelete}
              disabled={deleting}
              style={{
                height: 'var(--touch)', padding: '0 16px', borderRadius: 'var(--r-sm)',
                background: 'var(--c-err-soft)', border: 'none',
                color: 'var(--c-err)', fontSize: 14, fontWeight: 600,
                cursor: deleting ? 'not-allowed' : 'pointer', opacity: deleting ? 0.6 : 1,
              }}
            >
              Hapus Pin
            </button>
          )}
          <button
            onClick={onClose}
            style={{
              flex: 1, height: 'var(--touch)', borderRadius: 'var(--r-sm)',
              background: 'var(--c-surface-2)', border: '1px solid var(--c-border)',
              color: 'var(--c-t2)', fontSize: 14, fontWeight: 600, cursor: 'pointer',
            }}
          >
            Batal
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            style={{
              flex: 2, height: 'var(--touch)', borderRadius: 'var(--r-sm)',
              background: 'var(--c-brand)', border: 'none',
              color: 'var(--c-inv)', fontSize: 14, fontWeight: 700,
              cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.7 : 1,
            }}
          >
            {saving ? 'Menyimpan...' : 'Simpan Pin'}
          </button>
        </div>
      </div>
    </>
  );
}
