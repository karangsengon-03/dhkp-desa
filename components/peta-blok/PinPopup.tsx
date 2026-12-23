'use client';

/**
 * components/peta-blok/PinPopup.tsx
 * Popup yang muncul saat operator klik pin di peta blok.
 * Menampilkan semua record DHKP yang terhubung ke pin tersebut.
 */

import { useRef } from 'react';
import { useDialog } from '@/hooks/useDialog';
import { X, ExternalLink, Scroll, MapPin, Check, Pencil } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { PetaPin, DHKPRecord } from '@/types';
import { formatRupiah } from '@/lib/format';
import { ROUTES, ROUTE } from '@/lib/routes';
import { zIndex } from '@/tokens';

interface PinPopupProps {
  pin: PetaPin;
  records: DHKPRecord[];   // record DHKP yang NOP-nya ada di pin.nops
  onClose: () => void;
  onToggleLunas: (record: DHKPRecord, lunas: boolean) => void;
  /** Kunci global: status lunas tidak bisa diubah. Kunci blok hanya mengunci petanya. */
  dataTerkunci: boolean;
  /** Tidak ada bila peta terkunci */
  onEdit?: () => void;
}

export function PinPopup({ pin, records, onClose, onToggleLunas, dataTerkunci, onEdit }: PinPopupProps) {
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);
  useDialog(panelRef, onClose);

  return (
    <>
      {/* Backdrop ringan */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0,
          zIndex: zIndex.overlay,
          background: 'rgba(0,0,0,0.30)',
        }}
      />

      {/* Panel popup — muncul dari bawah layar */}
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={`Detail pin nomor ${pin.angkaPeta}`}
        className="animate-modal-in"
        style={{
          position: 'fixed', bottom: 0, left: 0, right: 0,
          zIndex: zIndex.modal,
          background: 'var(--c-surface)',
          borderRadius: 'var(--r-lg) var(--r-lg) 0 0',
          boxShadow: 'var(--sh-lg)',
          maxHeight: '70dvh',
          display: 'flex', flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '16px 20px 12px',
          borderBottom: '1px solid var(--c-border)',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 32, height: 32, borderRadius: '50%',
              background: 'var(--c-hero)', color: 'var(--c-inv)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 13, fontWeight: 800, flexShrink: 0,
            }}>
              {pin.angkaPeta}
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--c-t1)' }}>
                Nomor {pin.angkaPeta} di Peta
              </div>
              <div style={{ fontSize: 13, color: 'var(--c-t3)' }}>
                {records.length > 0
                  ? `${records.length} data DHKP terhubung`
                  : 'Belum ada data DHKP terhubung'}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup popup"
            style={{
              width: 'var(--touch)', height: 'var(--touch)', borderRadius: 8,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'var(--c-surface-2)', border: 'none',
              color: 'var(--c-t2)', cursor: 'pointer', flexShrink: 0,
            }}
          >
            <X size={16} />
          </button>
        </div>

        {onEdit && (
          <button type="button" className="btn btn-ghost" style={{ margin: '10px 20px 0' }} onClick={onEdit}>
            <Pencil size={16} /> Ubah pin
          </button>
        )}

        {/* Catatan pin jika ada */}
        {pin.catatan && (
          <div style={{
            margin: '10px 20px 0',
            padding: '8px 12px',
            background: 'var(--c-brand-soft)',
            borderRadius: 'var(--r-sm)',
            fontSize: 13, color: 'var(--c-brand-icon)',
            display: 'flex', gap: 6, alignItems: 'flex-start',
            flexShrink: 0,
          }}>
            <MapPin size={13} style={{ marginTop: 2, flexShrink: 0 }} />
            <span>{pin.catatan}</span>
          </div>
        )}

        {/* Daftar record DHKP */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '12px 20px 20px' }}>
          {records.length === 0 ? (
            <div style={{
              textAlign: 'center', padding: '24px 0',
              color: 'var(--c-t4)', fontSize: 14,
            }}>
              <MapPin size={28} style={{ opacity: 0.3, marginBottom: 8 }} />
              <p>Belum ada data DHKP yang dihubungkan ke pin ini.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {records.map((rec) => {
                const lunas = rec.statusLunas;
                return (
                  <div
                    key={rec.id}
                    style={{
                      padding: '12px 14px',
                      background: 'var(--c-surface-2)',
                      borderRadius: 'var(--r-md)',
                      border: '1px solid var(--c-border)',
                    }}
                  >
                    {/* Row 1: nomor + status */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--c-t3)' }}>
                        No. {rec.nomor}
                      </div>
                      <span className={`badge ${lunas ? 'badge-ok' : 'badge-err'}`}>
                        {lunas ? 'Lunas' : 'Belum Lunas'}
                      </span>
                    </div>

                    {/* Nama */}
                    <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--c-t1)', marginBottom: 4 }}>
                      {rec.namaWajibPajak}
                    </div>

                    {/* NOP */}
                    <div style={{ fontSize: 12, color: 'var(--c-t4)', fontFamily: 'var(--font-mono)', marginBottom: 8 }}>
                      {rec.nop}
                    </div>

                    {/* Luas + Pajak */}
                    <div style={{ display: 'flex', gap: 16, marginBottom: 10, flexWrap: 'wrap' }}>
                      <div>
                        <span style={{ fontSize: 11, color: 'var(--c-t4)', fontWeight: 500 }}>Luas Tanah</span>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-t2)' }}>{rec.luasTanah.toLocaleString('id')} m²</div>
                      </div>
                      <div>
                        <span style={{ fontSize: 11, color: 'var(--c-t4)', fontWeight: 500 }}>Pajak Terhutang</span>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-t2)' }}>{formatRupiah(rec.pajakTerhutang)}</div>
                      </div>
                    </div>

                    {!lunas && (
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ width: '100%', marginBottom: 8 }}
                        disabled={dataTerkunci}
                        onClick={() => {
                          if (window.confirm(`Tandai ${rec.namaWajibPajak} sudah lunas (${formatRupiah(rec.pajakTerhutang)})?`)) onToggleLunas(rec, true);
                        }}
                      >
                        <Check size={18} /> Tandai lunas
                      </button>
                    )}

                    {/* Tombol aksi */}
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        onClick={() => { onClose(); router.push(ROUTES.data + `?nop=${encodeURIComponent(rec.nop)}`); }}
                        style={{
                          flex: 1, height: 'var(--touch)', borderRadius: 'var(--r-sm)',
                          background: 'var(--c-brand-soft)', border: 'none',
                          color: 'var(--c-brand-icon)', fontSize: 13, fontWeight: 600,
                          cursor: 'pointer', display: 'flex', alignItems: 'center',
                          justifyContent: 'center', gap: 6,
                        }}
                      >
                        <ExternalLink size={13} />
                        Lihat Detail
                      </button>
                      <button
                        onClick={() => { onClose(); router.push(ROUTE.historiDetail(rec.nop)); }}
                        style={{
                          flex: 1, height: 'var(--touch)', borderRadius: 'var(--r-sm)',
                          background: 'var(--c-accent-soft)', border: 'none',
                          color: 'var(--c-accent-ink)', fontSize: 13, fontWeight: 600,
                          cursor: 'pointer', display: 'flex', alignItems: 'center',
                          justifyContent: 'center', gap: 6,
                        }}
                      >
                        <Scroll size={13} />
                        Histori Tanah
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
