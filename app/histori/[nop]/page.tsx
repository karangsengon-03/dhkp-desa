'use client';

import { useState, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Plus, Printer, Lock, Unlock, Edit2, AlertTriangle } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { useHistoriList, useHistoriEntri } from '@/hooks/useHistori';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/ui/Toast';
import { useGlobalLock } from '@/hooks/useGlobalLock';
import {
  updateHistoriHeader, setHistoriLock, addHistoriEntri,
  updateHistoriEntri, deleteHistoriEntri, getHistoriTanah,
} from '@/lib/firestore';
import { savedMessage } from '@/lib/write';
import { historiPrintHtml } from '@/lib/printHistori';
import { LoadError } from '@/components/ui/LoadError';
import { LockBanner } from '@/components/dhkp/LockBanner';
import { HistoriEntriForm } from '@/components/histori/HistoriEntriForm';
import { HistoriEntri } from '@/types';
import { ROUTES } from '@/lib/routes';
import { zIndex } from '@/tokens';

export default function HistoriDetailPage() {
  const params   = useParams<{ nop: string }>();
  const nop      = decodeURIComponent(params.nop);
  const router   = useRouter();
  const { user } = useAuth();
  const { showToast }    = useToast();
  const globalLock       = useGlobalLock();
  const { list, loading: listLoading, error: listError, retry: retryList } = useHistoriList();
  const { entri, loading, error: entriError, retry: retryEntri } = useHistoriEntri(nop);

  const header = list.find((h) => h.nop === nop);

  const [editHeader, setEditHeader] = useState(false);
  const [headerForm, setHeaderForm] = useState({ nomorLetterC: '', nomorPersil: '', kelasLahan: '' });
  const [showAdd,    setShowAdd]    = useState(false);
  const [editEntri,  setEditEntri]  = useState<HistoriEntri | null>(null);
  const [savingHdr,  setSavingHdr]  = useState(false);
  const [printing,   setPrinting]   = useState(false);

  const userName = user?.displayName ?? user?.email ?? 'Admin';
  const isLocked = header?.isLocked ?? false;
  const isGlobalLocked = globalLock.isLocked;

  async function handleSaveHeader() {
    if (!header) return;
    setSavingHdr(true);
    try {
      const status = await updateHistoriHeader(header, headerForm);
      showToast(savedMessage(status, 'Info tanah diperbarui'), 'success');
      setEditHeader(false);
    } catch { showToast('Gagal menyimpan.', 'danger'); }
    finally { setSavingHdr(false); }
  }

  async function handleToggleLock() {
    if (!header) return;
    try {
      const status = await setHistoriLock(header, !isLocked);
      showToast(savedMessage(status, isLocked ? 'Histori dibuka untuk edit' : 'Histori dikunci'), 'success');
    } catch {
      showToast('Gagal mengubah status kunci.', 'danger');
    }
  }

  async function handleAddEntri(data: Omit<HistoriEntri, 'id' | 'createdAt' | 'updatedAt'>) {
    const status = await addHistoriEntri(nop, data);
    showToast(savedMessage(status, 'Entri berhasil ditambahkan'), 'success');
  }

  async function handleEditEntri(data: Omit<HistoriEntri, 'id' | 'createdAt' | 'updatedAt'>) {
    if (!editEntri) return;
    const status = await updateHistoriEntri(nop, editEntri, data);
    showToast(savedMessage(status, 'Entri diperbarui'), 'success');
  }

  async function handleDeleteEntri() {
    if (!editEntri) return;
    const status = await deleteHistoriEntri(nop, editEntri);
    showToast(savedMessage(status, 'Entri dihapus'), 'success');
  }

  async function handlePrint() {
    // Jendela dibuka sebelum await agar tidak dianggap popup dan diblokir
    const w = window.open('', '_blank');
    if (!w) { showToast('Izinkan jendela pop-up untuk mencetak.', 'warning'); return; }
    setPrinting(true);
    try {
      const data = await getHistoriTanah(nop);
      if (!data) { w.close(); showToast('Data tidak ditemukan.', 'danger'); return; }
      w.document.write(historiPrintHtml(data.header, data.entri));
      w.document.close();
      w.focus();
      w.print();
    } catch {
      w.close();
      showToast('Gagal mencetak.', 'danger');
    } finally {
      setPrinting(false);
    }
  }

  const loadError = listError ?? entriError;
  if (loadError) {
    return (
      <AppShell>
        <LoadError error={loadError} onRetry={() => { retryList(); retryEntri(); }} />
      </AppShell>
    );
  }

  if (!header && !listLoading) {
    return (
      <AppShell>
        <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--c-t4)' }}>
          <AlertTriangle size={40} style={{ opacity: 0.3, marginBottom: 12 }} />
          <p>Dokumen histori tidak ditemukan untuk NOP ini.</p>
          <button onClick={() => router.push(ROUTES.histori)} style={{ marginTop: 12, padding: '8px 20px', borderRadius: 8, background: 'var(--c-brand)', color: 'var(--c-inv)', border: 'none', cursor: 'pointer', fontSize: 14, fontWeight: 600 }}>
            Kembali
          </button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <LockBanner lock={globalLock} />
      <div style={{ paddingBottom: 60 }}>

        {/* Header */}
        <div style={{ padding: '16px 0 12px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button onClick={() => router.push(ROUTES.histori)} aria-label="Kembali" style={{ width: 'var(--touch)', height: 'var(--touch)', borderRadius: 8, background: 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: 'var(--c-t2)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <ArrowLeft size={18} />
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 style={{ fontSize: 18, fontWeight: 800, color: 'var(--c-t1)', margin: 0, fontFamily: 'var(--font-mono)' }}>{nop}</h1>
            <div style={{ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
              {header?.nomorLetterC && <span className="badge badge-gold">Letter C: {header.nomorLetterC}</span>}
              {header?.nomorPersil  && <span className="badge badge-default">Persil {header.nomorPersil}</span>}
              {header?.kelasLahan   && <span className="badge badge-default">Kelas {header.kelasLahan}</span>}
              {isLocked && <span className="badge badge-default"><Lock size={9} style={{ marginRight: 3 }} />Terkunci</span>}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={handlePrint} disabled={printing} style={{ height: 'var(--touch)', padding: '0 14px', borderRadius: 8, background: 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: 'var(--c-t2)', fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Printer size={14} /> {printing ? 'Mencetak...' : 'Cetak'}
            </button>
            {!isGlobalLocked && (
              <button onClick={handleToggleLock} style={{ height: 'var(--touch)', padding: '0 14px', borderRadius: 8, background: isLocked ? 'var(--c-ok-soft)' : 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: isLocked ? 'var(--c-ok)' : 'var(--c-t2)', fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                {isLocked ? <><Unlock size={13} />Buka</> : <><Lock size={13} />Kunci</>}
              </button>
            )}
          </div>
        </div>

        {/* Edit header info */}
        {!isLocked && !isGlobalLocked && !editHeader && (
          <button
            onClick={() => { setHeaderForm({ nomorLetterC: header?.nomorLetterC ?? '', nomorPersil: header?.nomorPersil ?? '', kelasLahan: header?.kelasLahan ?? '' }); setEditHeader(true); }}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 8, background: 'transparent', border: '1px solid var(--c-border)', color: 'var(--c-t3)', fontSize: 13, fontWeight: 600, cursor: 'pointer', marginBottom: 16 }}
          >
            <Edit2 size={13} /> Edit Info Tanah (Letter C, Persil, Kelas)
          </button>
        )}

        {editHeader && (
          <div style={{ background: 'var(--c-surface-2)', border: '1px solid var(--c-border)', borderRadius: 12, padding: '16px', marginBottom: 16 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
              {(['nomorLetterC', 'nomorPersil', 'kelasLahan'] as const).map((k) => (
                <div key={k}>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--c-t3)', marginBottom: 4 }}>
                    {k === 'nomorLetterC' ? 'Nomor Letter C' : k === 'nomorPersil' ? 'Nomor Persil' : 'Kelas Lahan'}
                  </label>
                  <input
                    aria-label={k === 'nomorLetterC' ? 'Nomor Letter C' : k === 'nomorPersil' ? 'Nomor Persil' : 'Kelas Lahan'}
                    style={{ width: '100%', height: 'var(--touch)', padding: '0 10px', fontSize: 14, border: '1px solid var(--c-border)', borderRadius: 8, background: 'var(--c-surface)', color: 'var(--c-t1)', boxSizing: 'border-box' }}
                    value={headerForm[k]}
                    onChange={(e) => setHeaderForm((p) => ({ ...p, [k]: e.target.value }))}
                  />
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => setEditHeader(false)} style={{ flex: 1, height: 'var(--touch)', borderRadius: 8, background: 'var(--c-surface)', border: '1px solid var(--c-border)', color: 'var(--c-t2)', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Batal</button>
              <button onClick={handleSaveHeader} disabled={savingHdr} style={{ flex: 2, height: 'var(--touch)', borderRadius: 8, background: 'var(--c-brand)', border: 'none', color: 'var(--c-inv)', fontSize: 13, fontWeight: 700, cursor: 'pointer', opacity: savingHdr ? 0.6 : 1 }}>
                {savingHdr ? 'Menyimpan...' : 'Simpan Info'}
              </button>
            </div>
          </div>
        )}

        {/* Timeline entri */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--c-t1)' }}>
            Riwayat Kepemilikan
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--c-t3)', marginLeft: 8 }}>({entri.length} entri)</span>
          </div>
          {!isLocked && !isGlobalLocked && (
            <button
              onClick={() => setShowAdd(true)}
              style={{ display: 'flex', alignItems: 'center', gap: 6, height: 'var(--touch)', padding: '0 14px', borderRadius: 8, background: 'var(--c-brand)', border: 'none', color: 'var(--c-inv)', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
            >
              <Plus size={14} /> Tambah Entri
            </button>
          )}
        </div>

        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[1,2].map((i) => <div key={i} className="skeleton" style={{ height: 120, borderRadius: 10 }} />)}
          </div>
        ) : entri.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--c-t4)', border: '2px dashed var(--c-border)', borderRadius: 12 }}>
            <p style={{ fontSize: 14 }}>Belum ada entri. Tambah riwayat dari awal kepemilikan tanah ini.</p>
          </div>
        ) : (
          <div style={{ position: 'relative' }}>
            {/* Garis timeline vertikal */}
            <div style={{ position: 'absolute', left: 19, top: 20, bottom: 20, width: 2, background: 'var(--c-border)' }} />

            {entri.map((e, idx) => {
              const isAktif = !e.tahunBerakhir;
              return (
                <div key={e.id} style={{ position: 'relative', paddingLeft: 52, marginBottom: 16 }}>
                  {/* Dot timeline */}
                  <div style={{
                    position: 'absolute', left: 10, top: 16,
                    width: 20, height: 20, borderRadius: '50%',
                    background: isAktif ? 'var(--c-brand)' : 'var(--c-surface)',
                    border: `3px solid ${isAktif ? 'var(--c-brand)' : 'var(--c-border-md)'}`,
                    zIndex: zIndex.raised,
                  }} />

                  <div style={{ background: 'var(--c-surface)', border: `1px solid ${isAktif ? 'var(--c-brand)' : 'var(--c-border)'}`, borderRadius: 12, padding: '14px 16px' }}>
                    {/* Header entri */}
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8, gap: 8 }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--c-t4)' }}>#{idx + 1}</span>
                          {isAktif
                            ? <span className="badge badge-navy">Saat Ini</span>
                            : <span className="badge badge-default">{e.tahunMulai} – {e.tahunBerakhir}</span>
                          }
                          {!isAktif && <span style={{ fontSize: 12, color: 'var(--c-t4)' }}>{e.tahunMulai} – {e.tahunBerakhir}</span>}
                        </div>
                        <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--c-t1)', marginTop: 4 }}>{e.namaPemilik}</div>
                      </div>
                      {!isLocked && !isGlobalLocked && (
                        <button onClick={() => setEditEntri(e)} aria-label={`Ubah entri ${e.namaPemilik}`} style={{ width: 'var(--touch)', height: 'var(--touch)', borderRadius: 8, background: 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: 'var(--c-t3)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <Edit2 size={13} />
                        </button>
                      )}
                    </div>

                    {/* Pengelola */}
                    {e.namaPengelola !== e.namaPemilik && (
                      <div style={{ fontSize: 13, color: 'var(--c-t3)', marginBottom: 6 }}>
                        Dikelola: <strong>{e.namaPengelola}</strong>
                        <span className="badge badge-default" style={{ marginLeft: 8 }}>{e.statusPengelola}</span>
                      </div>
                    )}
                    {e.namaPengelola === e.namaPemilik && e.statusPengelola !== 'Pemilik' && (
                      <div style={{ fontSize: 13, color: 'var(--c-t3)', marginBottom: 6 }}>
                        <span className="badge badge-default">{e.statusPengelola}</span>
                      </div>
                    )}

                    {/* Luas */}
                    <div style={{ fontSize: 13, color: 'var(--c-t3)', marginBottom: 6 }}>
                      Luas: <strong>{e.luas.nilai} {e.luas.satuan === 'm2' ? 'm²' : e.luas.satuan}</strong>
                      <span style={{ color: 'var(--c-t4)', marginLeft: 8 }}>
                        ({e.luas.satuan === 'ha'
                          ? `${(e.luas.nilai * 10000).toLocaleString('id')} m²`
                          : `${(e.luas.nilai / 10000).toFixed(4)} ha`})
                      </span>
                    </div>

                    {/* Peralihan */}
                    <div style={{ padding: '8px 10px', background: 'var(--c-surface-2)', borderRadius: 8, fontSize: 13, marginTop: 6 }}>
                      <span style={{ fontWeight: 700, color: 'var(--c-accent-ink)' }}>{e.peralihan.jenis}</span>
                      {e.peralihan.dariNama && <span style={{ color: 'var(--c-t3)' }}> dari {e.peralihan.dariNama}</span>}
                      {e.peralihan.kepadaNama && <span style={{ color: 'var(--c-t3)' }}> kepada {e.peralihan.kepadaNama}</span>}
                      {e.peralihan.catatan && (
                        <div style={{ marginTop: 4, color: 'var(--c-t3)', lineHeight: 1.5, fontStyle: 'italic' }}>
                          {e.peralihan.catatan}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Form tambah entri */}
      {showAdd && (
        <HistoriEntriForm
          mode="add"
          urutanBerikutnya={entri.length + 1}
          onSave={handleAddEntri}
          onClose={() => setShowAdd(false)}
          editedBy={userName}
        />
      )}

      {/* Form edit entri */}
      {editEntri && (
        <HistoriEntriForm
          mode="edit"
          initial={editEntri}
          urutanBerikutnya={entri.length + 1}
          onSave={handleEditEntri}
          onDelete={handleDeleteEntri}
          onClose={() => setEditEntri(null)}
          editedBy={userName}
        />
      )}
    </AppShell>
  );
}
