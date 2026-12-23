'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Scroll, Search, Lock, Unlock, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { useHistoriList } from '@/hooks/useHistori';
import { useAuth } from '@/hooks/useAuth';
import { useGlobalLock } from '@/hooks/useGlobalLock';
import { useToast } from '@/components/ui/Toast';
import { createHistoriTanah, deleteHistoriTanah, HistoriExistsError } from '@/lib/firestore';
import { savedMessage } from '@/lib/write';
import { LoadError } from '@/components/ui/LoadError';
import { LockBanner } from '@/components/dhkp/LockBanner';
import { ROUTE } from '@/lib/routes';
import { Modal } from '@/components/ui/Modal';

const EMPTY_FORM = { nop: '', nomorLetterC: '', nomorPersil: '', kelasLahan: '', isLocked: false };

export default function HistoriPage() {
  const router          = useRouter();
  const { list, loading, error, retry } = useHistoriList();
  const { user }        = useAuth();
  const globalLock      = useGlobalLock();
  const { showToast }   = useToast();

  const [search,       setSearch]       = useState('');
  const [showAdd,      setShowAdd]      = useState(false);
  const [form,         setForm]         = useState(EMPTY_FORM);
  const [saving,       setSaving]       = useState(false);
  const [deletingNop,  setDeletingNop]  = useState<string | null>(null);

  const userName = user?.displayName ?? user?.email ?? 'Admin';
  const isGlobalLocked = globalLock.isLocked;

  const filtered = list.filter((h) => {
    const q = search.toLowerCase();
    return [h.nop, h.nomorLetterC, h.nomorPersil].some((v) => (v ?? '').toLowerCase().includes(q));
  });

  function setField(key: keyof typeof form, val: string | boolean) {
    setForm((p) => ({ ...p, [key]: val }));
  }

  async function handleAdd() {
    if (!form.nop.trim()) { showToast('NOP wajib diisi.', 'danger'); return; }
    setSaving(true);
    const nop = form.nop.trim();
    try {
      const status = await createHistoriTanah({ ...form, nop, createdBy: userName });
      showToast(savedMessage(status, 'Dokumen histori berhasil dibuat'), 'success');
      router.push(ROUTE.historiDetail(nop));
      setShowAdd(false);
      setForm(EMPTY_FORM);
    } catch (err) {
      if (err instanceof HistoriExistsError) {
        showToast(`${err.message} Membuka yang sudah ada.`, 'warning');
        router.push(ROUTE.historiDetail(nop));
      } else {
        showToast('Gagal membuat dokumen histori. Periksa koneksi.', 'danger');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(nop: string) {
    if (!window.confirm(`Hapus seluruh histori untuk NOP ${nop}? Semua entri akan hilang permanen.`)) return;
    setDeletingNop(nop);
    try {
      const status = await deleteHistoriTanah(nop);
      showToast(savedMessage(status, 'Histori dihapus'), 'success');
    } catch {
      showToast('Gagal menghapus histori. Periksa koneksi dan status kunci.', 'danger');
    } finally {
      setDeletingNop(null);
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', height: 'var(--touch)', padding: '0 12px', fontSize: 15,
    border: '1px solid var(--c-border)', borderRadius: 8,
    background: 'var(--c-surface-2)', color: 'var(--c-t1)', boxSizing: 'border-box',
  };

  return (
    <AppShell>
      <LockBanner lock={globalLock} />
      <div>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 0 16px', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--c-t1)', margin: 0 }}>Histori Tanah</h1>
            <p style={{ fontSize: 14, color: 'var(--c-t3)', margin: '4px 0 0' }}>{list.length} bidang tanah terdaftar</p>
          </div>
          {!isGlobalLocked && (
            <button
              onClick={() => setShowAdd(true)}
              style={{ display: 'flex', alignItems: 'center', gap: 8, height: 'var(--touch)', padding: '0 20px', borderRadius: 'var(--r-sm)', background: 'var(--c-brand)', border: 'none', color: 'var(--c-inv)', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}
            >
              <Plus size={16} /> Tambah Histori
            </button>
          )}
        </div>

        {/* Search */}
        <div style={{ position: 'relative', marginBottom: 16 }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--c-t4)', pointerEvents: 'none' }} />
          <input
            type="text" aria-label="Cari histori" placeholder="Cari NOP, Letter C, atau nomor persil..."
            value={search} onChange={(e) => setSearch(e.target.value)}
            style={{ ...inputStyle, paddingLeft: 38 }}
          />
        </div>

        {/* List */}
        {error ? (
          <LoadError error={error} onRetry={retry} />
        ) : loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[1,2,3].map((i) => <div key={i} className="skeleton" style={{ height: 80, borderRadius: 12 }} />)}
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--c-t4)' }}>
            <Scroll size={44} style={{ opacity: 0.25, marginBottom: 12 }} />
            <p style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>
              {search ? 'Tidak ada hasil ditemukan' : 'Belum ada data histori tanah'}
            </p>
            <p style={{ fontSize: 14 }}>
              {search ? 'Coba kata kunci lain.' : 'Tambah histori pertama dari Letter C / Buku Kerawangan.'}
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filtered.map((h) => (
              <div key={h.nop} style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border)', borderRadius: 12, overflow: 'hidden', opacity: deletingNop === h.nop ? 0.5 : 1, transition: 'opacity 200ms' }}>
                <button
                  onClick={() => router.push(ROUTE.historiDetail(h.nop))}
                  style={{ display: 'block', width: '100%', padding: '14px 16px', background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left' }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                    <div style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--c-accent-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Scroll size={18} color="var(--c-accent-dark)" />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, color: 'var(--c-t4)', fontFamily: 'var(--font-mono)', marginBottom: 2 }}>{h.nop}</div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {h.nomorLetterC && <span className="badge badge-gold">Letter C: {h.nomorLetterC}</span>}
                        {h.nomorPersil  && <span className="badge badge-default">Persil {h.nomorPersil}</span>}
                        {h.kelasLahan   && <span className="badge badge-default">Kelas {h.kelasLahan}</span>}
                        {h.isLocked && <span className="badge badge-default"><Lock size={9} style={{ marginRight: 3 }} />Terkunci</span>}
                      </div>
                    </div>
                  </div>
                </button>

                {!isGlobalLocked && !h.isLocked && (
                  <div style={{ display: 'flex', borderTop: '1px solid var(--c-border)' }}>
                    <button
                      onClick={() => handleDelete(h.nop)}
                      disabled={deletingNop === h.nop}
                      style={{ flex: 1, height: 'var(--touch)', border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--c-err)', fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                    >
                      <Trash2 size={13} /> Hapus Histori
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal tambah */}
      {showAdd && (
        <Modal open={showAdd} title="Tambah Histori Tanah Baru" onClose={() => { setShowAdd(false); setForm(EMPTY_FORM); }}>
          <div style={{ padding: '4px 0', display: 'flex', flexDirection: 'column', gap: 12 }}>

            {/* Info */}
            <div style={{ padding: '10px 12px', background: 'var(--c-brand-soft)', borderRadius: 8, fontSize: 13, color: 'var(--c-brand-icon)' }}>
              Isi data identitas bidang tanah di bawah. Setelah disimpan, Anda akan langsung diarahkan ke halaman histori untuk mengisi riwayat kepemilikan lengkap (nama pemilik, peralihan, luas, keterangan, dll.).
            </div>

            <div>
              <label htmlFor="hist-nop" style={{ display: 'block', fontSize: 15, fontWeight: 600, color: 'var(--c-t3)', marginBottom: 6 }}>
                NOP <span style={{ color: 'var(--c-err)' }}>*</span>
                <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--c-t4)', marginLeft: 6 }}>
                  (boleh isi manual jika tanah belum di DHKP)
                </span>
              </label>
              <input id="hist-nop" style={inputStyle} placeholder="XX.XX.XXX.XXX.XXXX.X atau tulis manual"
                value={form.nop} onChange={(e) => setField('nop', e.target.value)} />
            </div>

            <div>
              <label htmlFor="hist-letterc" style={{ display: 'block', fontSize: 15, fontWeight: 600, color: 'var(--c-t3)', marginBottom: 6 }}>Nomor Letter C</label>
              <input id="hist-letterc" style={inputStyle} placeholder="Misal: C.245" value={form.nomorLetterC} onChange={(e) => setField('nomorLetterC', e.target.value)} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label htmlFor="hist-persil" style={{ display: 'block', fontSize: 15, fontWeight: 600, color: 'var(--c-t3)', marginBottom: 6 }}>Nomor Persil</label>
                <input id="hist-persil" style={inputStyle} placeholder="Misal: 12" value={form.nomorPersil} onChange={(e) => setField('nomorPersil', e.target.value)} />
              </div>
              <div>
                <label htmlFor="hist-kelas" style={{ display: 'block', fontSize: 15, fontWeight: 600, color: 'var(--c-t3)', marginBottom: 6 }}>Kelas Lahan</label>
                <input id="hist-kelas" style={inputStyle} placeholder="Misal: D/II" value={form.kelasLahan} onChange={(e) => setField('kelasLahan', e.target.value)} />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <button onClick={() => { setShowAdd(false); setForm(EMPTY_FORM); }} style={{ flex: 1, height: 'var(--touch)', borderRadius: 'var(--r-sm)', background: 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: 'var(--c-t2)', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>Batal</button>
              <button onClick={handleAdd} disabled={saving || !form.nop.trim()} style={{ flex: 2, height: 'var(--touch)', borderRadius: 'var(--r-sm)', background: 'var(--c-brand)', border: 'none', color: 'var(--c-inv)', fontSize: 14, fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer', opacity: saving || !form.nop.trim() ? 0.6 : 1 }}>
                {saving ? 'Menyimpan...' : 'Buat & Buka Histori'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </AppShell>
  );
}
