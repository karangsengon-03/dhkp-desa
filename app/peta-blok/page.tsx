'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Map, Lock, Unlock, Trash2, Edit2 } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { usePetaBlokList } from '@/hooks/usePetaBlok';
import { useAuth } from '@/hooks/useAuth';
import { useGlobalLock } from '@/hooks/useGlobalLock';
import { useToast } from '@/components/ui/Toast';
import { addPetaBlok, updatePetaBlok, deletePetaBlok } from '@/lib/firestore';
import { ROUTE } from '@/lib/routes';
import { Modal } from '@/components/ui/Modal';

export default function PetaBlokPage() {
  const router          = useRouter();
  const { bloks, loading } = usePetaBlokList();
  const { user }        = useAuth();
  const globalLock      = useGlobalLock();
  const { showToast }   = useToast();

  const [showAdd,     setShowAdd]     = useState(false);
  const [namaBlok,    setNamaBlok]    = useState('');
  const [editId,      setEditId]      = useState<string | null>(null);
  const [editNama,    setEditNama]    = useState('');
  const [saving,      setSaving]      = useState(false);
  const [deletingId,  setDeletingId]  = useState<string | null>(null);

  const userName = user?.displayName ?? user?.email ?? 'Admin';
  const isLocked = globalLock.isLocked;

  async function handleAdd() {
    if (!namaBlok.trim()) return;
    setSaving(true);
    try {
      const id = await addPetaBlok(namaBlok.trim(), userName);
      showToast('Blok berhasil ditambahkan.', 'success');
      setShowAdd(false);
      setNamaBlok('');
      router.push(ROUTE.petaBlokDetail(id));
    } catch {
      showToast('Gagal menambah blok. Coba lagi.', 'danger');
    } finally {
      setSaving(false);
    }
  }

  async function handleRename() {
    if (!editId || !editNama.trim()) return;
    setSaving(true);
    try {
      await updatePetaBlok(editId, { nama: editNama.trim() });
      showToast('Nama blok diperbarui.', 'success');
      setEditId(null);
    } catch {
      showToast('Gagal memperbarui nama.', 'danger');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string, nama: string) {
    if (!window.confirm(`Hapus blok "${nama}" beserta semua pin dan gambarnya? Aksi ini tidak bisa dibatalkan.`)) return;
    setDeletingId(id);
    try {
      await deletePetaBlok(id);
      showToast(`Blok "${nama}" dihapus.`, 'success');
    } catch {
      showToast('Gagal menghapus blok.', 'danger');
    } finally {
      setDeletingId(null);
    }
  }

  async function handleToggleLock(id: string, current: boolean) {
    try {
      await updatePetaBlok(id, { isLocked: !current });
      showToast(current ? 'Blok dibuka untuk edit.' : 'Blok dikunci.', 'success');
    } catch {
      showToast('Gagal mengubah status kunci.', 'danger');
    }
  }

  return (
    <AppShell>
      <div style={{ maxWidth: 720, margin: '0 auto', padding: '0 16px 40px' }}>

        {/* Page header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '20px 0 16px', gap: 12, flexWrap: 'wrap',
        }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--c-t1)', margin: 0 }}>Peta Blok</h1>
            <p style={{ fontSize: 14, color: 'var(--c-t3)', margin: '4px 0 0' }}>
              {bloks.length} blok terdaftar
            </p>
          </div>
          {!isLocked && (
            <button
              onClick={() => setShowAdd(true)}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                height: 44, padding: '0 20px', borderRadius: 'var(--r-sm)',
                background: 'var(--c-navy)', border: 'none',
                color: 'var(--c-inv)', fontSize: 14, fontWeight: 700, cursor: 'pointer',
              }}
            >
              <Plus size={16} />
              Tambah Blok
            </button>
          )}
        </div>

        {/* List */}
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton" style={{ height: 80, borderRadius: 12 }} />
            ))}
          </div>
        ) : bloks.length === 0 ? (
          <div style={{
            textAlign: 'center', padding: '60px 20px',
            color: 'var(--c-t4)',
          }}>
            <Map size={44} style={{ opacity: 0.25, marginBottom: 12 }} />
            <p style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>Belum ada blok peta</p>
            <p style={{ fontSize: 14 }}>Tambah blok pertama untuk mulai memetakan data DHKP.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {bloks.map((blok) => (
              <div
                key={blok.id}
                style={{
                  background: 'var(--c-surface)',
                  border: '1px solid var(--c-border)',
                  borderRadius: 12,
                  overflow: 'hidden',
                  opacity: deletingId === blok.id ? 0.5 : 1,
                  transition: 'opacity 200ms',
                }}
              >
                {/* Klik area → buka detail */}
                <button
                  onClick={() => router.push(ROUTE.petaBlokDetail(blok.id))}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 14,
                    width: '100%', padding: '14px 16px',
                    background: 'transparent', border: 'none',
                    cursor: 'pointer', textAlign: 'left',
                  }}
                >
                  <div style={{
                    width: 44, height: 44, borderRadius: 10, flexShrink: 0,
                    background: blok.hasImage ? 'var(--c-navy-soft)' : 'var(--c-surface-2)',
                    border: '1px solid var(--c-border)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <Map size={20} color={blok.hasImage ? 'var(--c-navy)' : 'var(--c-t4)'} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--c-t1)', marginBottom: 2 }}>
                      {blok.nama}
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <span className="badge badge-navy">{blok.pinCount} pin</span>
                      {!blok.hasImage && <span className="badge badge-warn">Belum ada gambar</span>}
                      {blok.isLocked && <span className="badge badge-default"><Lock size={9} style={{ marginRight: 3 }} />Terkunci</span>}
                    </div>
                  </div>
                </button>

                {/* Aksi bawah */}
                {!isLocked && (
                  <div style={{
                    display: 'flex', gap: 0,
                    borderTop: '1px solid var(--c-border)',
                  }}>
                    <button
                      onClick={() => { setEditId(blok.id); setEditNama(blok.nama); }}
                      style={{
                        flex: 1, height: 40, border: 'none',
                        background: 'transparent', cursor: 'pointer',
                        color: 'var(--c-t3)', fontSize: 13, fontWeight: 600,
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                        borderRight: '1px solid var(--c-border)',
                      }}
                    >
                      <Edit2 size={13} /> Ubah Nama
                    </button>
                    <button
                      onClick={() => handleToggleLock(blok.id, blok.isLocked)}
                      style={{
                        flex: 1, height: 40, border: 'none',
                        background: 'transparent', cursor: 'pointer',
                        color: blok.isLocked ? 'var(--c-ok)' : 'var(--c-t3)',
                        fontSize: 13, fontWeight: 600,
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                        borderRight: '1px solid var(--c-border)',
                      }}
                    >
                      {blok.isLocked ? <><Unlock size={13} /> Buka Kunci</> : <><Lock size={13} /> Kunci Blok</>}
                    </button>
                    <button
                      onClick={() => handleDelete(blok.id, blok.nama)}
                      disabled={deletingId === blok.id}
                      style={{
                        flex: 1, height: 40, border: 'none',
                        background: 'transparent', cursor: 'pointer',
                        color: 'var(--c-err)', fontSize: 13, fontWeight: 600,
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                      }}
                    >
                      <Trash2 size={13} /> Hapus
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal: Tambah blok */}
      {showAdd && (
        <Modal open={showAdd} title="Tambah Blok Peta" onClose={() => { setShowAdd(false); setNamaBlok(''); }}>
          <div style={{ padding: '4px 0' }}>
            <label style={{ display: 'block', fontSize: 15, fontWeight: 600, color: 'var(--c-t3)', marginBottom: 8 }}>
              Nama Blok
            </label>
            <input
              type="text"
              autoFocus
              placeholder="Misal: Blok I, Blok Utara, Blok Sawah..."
              value={namaBlok}
              onChange={(e) => setNamaBlok(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
              style={{
                width: '100%', height: 44, padding: '0 12px',
                fontSize: 15, border: '1px solid var(--c-border)',
                borderRadius: 8, background: 'var(--c-surface-2)',
                color: 'var(--c-t1)', boxSizing: 'border-box',
              }}
            />
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button
                onClick={() => { setShowAdd(false); setNamaBlok(''); }}
                style={{
                  flex: 1, height: 44, borderRadius: 'var(--r-sm)',
                  background: 'var(--c-surface-2)', border: '1px solid var(--c-border)',
                  color: 'var(--c-t2)', fontSize: 14, fontWeight: 600, cursor: 'pointer',
                }}
              >
                Batal
              </button>
              <button
                onClick={handleAdd}
                disabled={saving || !namaBlok.trim()}
                style={{
                  flex: 2, height: 44, borderRadius: 'var(--r-sm)',
                  background: 'var(--c-navy)', border: 'none',
                  color: 'var(--c-inv)', fontSize: 14, fontWeight: 700,
                  cursor: saving || !namaBlok.trim() ? 'not-allowed' : 'pointer',
                  opacity: saving || !namaBlok.trim() ? 0.6 : 1,
                }}
              >
                {saving ? 'Menyimpan...' : 'Tambah & Buka Blok'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Edit nama */}
      {editId && (
        <Modal open={!!editId} title="Ubah Nama Blok" onClose={() => setEditId(null)}>
          <div style={{ padding: '4px 0' }}>
            <label style={{ display: 'block', fontSize: 15, fontWeight: 600, color: 'var(--c-t3)', marginBottom: 8 }}>
              Nama Blok
            </label>
            <input
              type="text"
              autoFocus
              value={editNama}
              onChange={(e) => setEditNama(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleRename(); }}
              style={{
                width: '100%', height: 44, padding: '0 12px',
                fontSize: 15, border: '1px solid var(--c-border)',
                borderRadius: 8, background: 'var(--c-surface-2)',
                color: 'var(--c-t1)', boxSizing: 'border-box',
              }}
            />
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button onClick={() => setEditId(null)} style={{ flex: 1, height: 44, borderRadius: 'var(--r-sm)', background: 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: 'var(--c-t2)', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>Batal</button>
              <button onClick={handleRename} disabled={saving || !editNama.trim()} style={{ flex: 2, height: 44, borderRadius: 'var(--r-sm)', background: 'var(--c-navy)', border: 'none', color: 'var(--c-inv)', fontSize: 14, fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.6 : 1 }}>
                {saving ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </AppShell>
  );
}
