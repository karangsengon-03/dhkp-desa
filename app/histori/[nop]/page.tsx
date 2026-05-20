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
  upsertHistoriTanah, addHistoriEntri,
  updateHistoriEntri, deleteHistoriEntri, getHistoriTanah,
} from '@/lib/firestore';
import { HistoriEntriForm } from '@/components/histori/HistoriEntriForm';
import { HistoriEntri, HistoriTanah } from '@/types';
import { ROUTES } from '@/lib/routes';
import { zIndex } from '@/tokens';

export default function HistoriDetailPage() {
  const params   = useParams<{ nop: string }>();
  const nop      = decodeURIComponent(params.nop);
  const router   = useRouter();
  const { user } = useAuth();
  const { showToast }    = useToast();
  const globalLock       = useGlobalLock();
  const { list }         = useHistoriList();
  const { entri, loading } = useHistoriEntri(nop);

  const header = list.find((h) => h.nop === nop) as HistoriTanah | undefined;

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
      await upsertHistoriTanah({ ...header, ...headerForm, createdBy: userName });
      showToast('Info tanah diperbarui.', 'success');
      setEditHeader(false);
    } catch { showToast('Gagal menyimpan.', 'danger'); }
    finally { setSavingHdr(false); }
  }

  async function handleToggleLock() {
    if (!header) return;
    await upsertHistoriTanah({ ...header, isLocked: !isLocked, createdBy: userName });
    showToast(isLocked ? 'Histori dibuka untuk edit.' : 'Histori dikunci.', 'success');
  }

  async function handleAddEntri(data: Omit<HistoriEntri, 'id' | 'createdAt' | 'updatedAt'>) {
    await addHistoriEntri(nop, data);
    showToast('Entri berhasil ditambahkan.', 'success');
  }

  async function handleEditEntri(data: Omit<HistoriEntri, 'id' | 'createdAt' | 'updatedAt'>) {
    if (!editEntri) return;
    await updateHistoriEntri(nop, editEntri.id, data);
    showToast('Entri diperbarui.', 'success');
  }

  async function handleDeleteEntri() {
    if (!editEntri) return;
    await deleteHistoriEntri(nop, editEntri.id);
    showToast('Entri dihapus.', 'success');
  }

  async function handlePrint() {
    setPrinting(true);
    try {
      const data = await getHistoriTanah(nop);
      if (!data) { showToast('Data tidak ditemukan.', 'danger'); return; }

      const { header: h, entri: entries } = data;

      const rows = entries.map((e, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>${e.tahunMulai}${e.tahunBerakhir ? ` – ${e.tahunBerakhir}` : ' – sekarang'}</td>
          <td>${e.namaPemilik}</td>
          <td>${e.namaPengelola}<br><small style="color:#666">${e.statusPengelola}</small></td>
          <td>${e.luas.nilai} ${e.luas.satuan === 'm2' ? 'm²' : e.luas.satuan}</td>
          <td>
            <strong>${e.peralihan.jenis}</strong>
            ${e.peralihan.dariNama ? `<br>Dari: ${e.peralihan.dariNama}` : ''}
            ${e.peralihan.kepadaNama ? `<br>Kepada: ${e.peralihan.kepadaNama}` : ''}
            ${e.peralihan.catatan ? `<br><em style="color:#555;font-size:12px">${e.peralihan.catatan}</em>` : ''}
          </td>
        </tr>`).join('');

      const html = `<!DOCTYPE html>
<html lang="id"><head><meta charset="UTF-8">
<title>Histori Tanah — NOP ${h.nop}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Times New Roman', serif; font-size: 12pt; color: #000; padding: 20mm 20mm 20mm 25mm; }
  h1 { font-size: 16pt; text-align: center; margin-bottom: 4px; }
  h2 { font-size: 12pt; text-align: center; font-weight: normal; margin-bottom: 16px; }
  .meta { border: 1px solid #000; padding: 10px 14px; margin-bottom: 16px; display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .meta-item label { font-weight: bold; font-size: 10pt; }
  .meta-item span  { font-size: 10pt; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 10pt; }
  th, td { border: 1px solid #000; padding: 5px 8px; vertical-align: top; }
  th { background: #e0e0e0; font-weight: bold; text-align: center; }
  tr:nth-child(even) td { background: #f9f9f9; }
  .footer { margin-top: 20px; text-align: right; font-size: 10pt; }
  @media print { body { padding: 0; } @page { margin: 20mm 20mm 20mm 25mm; } }
</style></head><body>
  <h1>RIWAYAT KEPEMILIKAN TANAH</h1>
  <h2>Desa Karang Sengon — Kecamatan Klabang — Kabupaten Bondowoso</h2>
  <div class="meta">
    <div class="meta-item"><label>NOP / NOP SPPT</label><br><span>${h.nop}</span></div>
    <div class="meta-item"><label>Nomor Letter C</label><br><span>${h.nomorLetterC || '-'}</span></div>
    <div class="meta-item"><label>Nomor Persil</label><br><span>${h.nomorPersil || '-'}</span></div>
    <div class="meta-item"><label>Kelas Lahan</label><br><span>${h.kelasLahan || '-'}</span></div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:30px">No.</th>
        <th style="width:90px">Periode</th>
        <th>Nama Pemilik</th>
        <th>Pengelola</th>
        <th style="width:80px">Luas</th>
        <th>Peralihan / Keterangan</th>
      </tr>
    </thead>
    <tbody>${rows || '<tr><td colspan="6" style="text-align:center">Belum ada entri.</td></tr>'}</tbody>
  </table>
  <div class="footer">
    Dicetak pada: ${new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })}
  </div>
</body></html>`;

      const w = window.open('', '_blank');
      if (w) { w.document.write(html); w.document.close(); w.onload = () => w.print(); }
    } catch { showToast('Gagal mencetak.', 'danger'); }
    finally { setPrinting(false); }
  }

  if (!header && list.length > 0) {
    return (
      <AppShell>
        <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--c-t4)' }}>
          <AlertTriangle size={40} style={{ opacity: 0.3, marginBottom: 12 }} />
          <p>Dokumen histori tidak ditemukan untuk NOP ini.</p>
          <button onClick={() => router.push(ROUTES.histori)} style={{ marginTop: 12, padding: '8px 20px', borderRadius: 8, background: 'var(--c-navy)', color: 'var(--c-inv)', border: 'none', cursor: 'pointer', fontSize: 14, fontWeight: 600 }}>
            Kembali
          </button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div style={{ maxWidth: 800, margin: '0 auto', padding: '0 16px 60px' }}>

        {/* Header */}
        <div style={{ padding: '16px 0 12px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button onClick={() => router.push(ROUTES.histori)} aria-label="Kembali" style={{ width: 40, height: 40, borderRadius: 8, background: 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: 'var(--c-t2)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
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
            <button onClick={handlePrint} disabled={printing} style={{ height: 40, padding: '0 14px', borderRadius: 8, background: 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: 'var(--c-t2)', fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Printer size={14} /> {printing ? 'Mencetak...' : 'Cetak'}
            </button>
            {!isGlobalLocked && (
              <button onClick={handleToggleLock} style={{ height: 40, padding: '0 14px', borderRadius: 8, background: isLocked ? 'var(--c-ok-soft)' : 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: isLocked ? 'var(--c-ok)' : 'var(--c-t2)', fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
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
            <Edit2 size={13} /> Edit Info Tanah (NOP, Letter C, Persil, Kelas)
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
                    style={{ width: '100%', height: 40, padding: '0 10px', fontSize: 14, border: '1px solid var(--c-border)', borderRadius: 8, background: 'var(--c-surface)', color: 'var(--c-t1)', boxSizing: 'border-box' }}
                    value={headerForm[k]}
                    onChange={(e) => setHeaderForm((p) => ({ ...p, [k]: e.target.value }))}
                  />
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => setEditHeader(false)} style={{ flex: 1, height: 38, borderRadius: 8, background: 'var(--c-surface)', border: '1px solid var(--c-border)', color: 'var(--c-t2)', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Batal</button>
              <button onClick={handleSaveHeader} disabled={savingHdr} style={{ flex: 2, height: 38, borderRadius: 8, background: 'var(--c-navy)', border: 'none', color: 'var(--c-inv)', fontSize: 13, fontWeight: 700, cursor: 'pointer', opacity: savingHdr ? 0.6 : 1 }}>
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
              style={{ display: 'flex', alignItems: 'center', gap: 6, height: 36, padding: '0 14px', borderRadius: 8, background: 'var(--c-navy)', border: 'none', color: 'var(--c-inv)', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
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
                    background: isAktif ? 'var(--c-navy)' : 'var(--c-surface)',
                    border: `3px solid ${isAktif ? 'var(--c-navy)' : 'var(--c-border-md)'}`,
                    zIndex: zIndex.raised,
                  }} />

                  <div style={{ background: 'var(--c-surface)', border: `1px solid ${isAktif ? 'var(--c-navy)' : 'var(--c-border)'}`, borderRadius: 12, padding: '14px 16px' }}>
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
                        <button onClick={() => setEditEntri(e)} style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: 'var(--c-t3)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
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
                      <span style={{ fontWeight: 700, color: 'var(--c-gold-dark)' }}>{e.peralihan.jenis}</span>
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
