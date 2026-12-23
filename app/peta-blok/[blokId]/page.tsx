'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import {
  ArrowLeft, Upload, MapPin, Lock, Unlock,
  Info, AlertTriangle, Loader,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { usePetaBlokList, usePetaPin } from '@/hooks/usePetaBlok';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/ui/Toast';
import { getDHKP, getPetaBlokImage, savePetaBlokImage, setPetaBlokLock, addPetaPin, updatePetaPin, deletePetaPin } from '@/lib/firestore';
import { compressToLimit, formatFileSize } from '@/lib/imageCompress';
import { savedMessage } from '@/lib/write';
import { useGlobalLock } from '@/hooks/useGlobalLock';
import { LoadError } from '@/components/ui/LoadError';
import { LockBanner } from '@/components/dhkp/LockBanner';
import { PinPopup } from '@/components/peta-blok/PinPopup';
import { PinForm } from '@/components/peta-blok/PinForm';
import { DHKPRecord, PetaPin } from '@/types';
import { ROUTES } from '@/lib/routes';
import { zIndex } from '@/tokens';

export default function PetaBlokDetailPage() {
  const params            = useParams<{ blokId: string }>();
  const blokId            = decodeURIComponent(params.blokId);
  const router            = useRouter();
  const { user }          = useAuth();
  const { showToast }     = useToast();
  const { bloks, loading: bloksLoading, error: bloksError, retry: retryBloks } = usePetaBlokList();
  const { pins, loading: pinsLoading, error: pinsError, retry: retryPins } = usePetaPin(blokId);
  const globalLock        = useGlobalLock();

  const blok = bloks.find((b) => b.id === blokId);

  const [imgSrc,       setImgSrc]       = useState<string | null>(null);
  // imgLoading di-derive dari blokId mana yang gambarnya sudah selesai
  // di-fetch, bukan useState terpisah yang di-set sinkron di body efek.
  const [imgLoadedFor, setImgLoadedFor] = useState<string | null>(null);
  const imgLoading = imgLoadedFor !== blokId;
  const [uploading,    setUploading]    = useState(false);
  const [allRecords,   setAllRecords]   = useState<DHKPRecord[]>([]);
  const [selectedPin,  setSelectedPin]  = useState<PetaPin | null>(null);  // popup mode
  const [addCoords,    setAddCoords]    = useState<{ xPct: number; yPct: number } | null>(null); // add mode
  const [editPin,      setEditPin]      = useState<PetaPin | null>(null);  // edit mode
  const [addModeOn,    setAddModeOn]    = useState(false);
  const imgContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef    = useRef<HTMLInputElement>(null);
  const tahun           = new Date().getFullYear();
  const userName        = user?.displayName ?? user?.email ?? 'Admin';
  const blokLocked      = blok?.isLocked ?? false;
  // Kunci global maupun kunci blok sama-sama menutup perubahan
  const isLocked        = blokLocked || globalLock.isLocked;

  // Load gambar & semua record DHKP
  useEffect(() => {
    getPetaBlokImage(blokId)
      .then(setImgSrc)
      .catch(() => showToast('Gagal memuat gambar peta. Periksa koneksi.', 'danger'))
      .finally(() => setImgLoadedFor(blokId));
    // Awal tahun, data tahun berjalan mungkin belum disiapkan
    getDHKP(tahun)
      .then((records) => (records.length > 0 ? records : getDHKP(tahun - 1)))
      .then(setAllRecords)
      .catch(() => showToast('Gagal memuat data DHKP.', 'danger'));
  }, [blokId, tahun, showToast]);

  // Upload foto baru
  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !blok) return;
    setUploading(true);
    try {
      const result = await compressToLimit(file);
      const status = await savePetaBlokImage(blok, result.dataUrl, result.sizeKB, file.name);
      setImgSrc(result.dataUrl);
      showToast(savedMessage(status, `Gambar disimpan (${formatFileSize(result.sizeKB)})`), 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal upload gambar.', 'danger');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  // Tap pada gambar (mode tambah pin)
  const handleImageClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!addModeOn || isLocked || !imgSrc) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width)  * 100;
    const yPct = ((e.clientY - rect.top)  / rect.height) * 100;
    setAddCoords({ xPct, yPct });
  }, [addModeOn, isLocked, imgSrc]);

  // Helpers save/delete
  async function handleAddPin(data: Omit<PetaPin, 'id' | 'createdAt' | 'updatedAt'>) {
    if (!blok) return;
    const status = await addPetaPin(blok, data);
    showToast(savedMessage(status, 'Pin berhasil ditambahkan'), 'success');
  }
  async function handleEditPin(data: Omit<PetaPin, 'id' | 'createdAt' | 'updatedAt'>) {
    if (!editPin || !blok) return;
    const status = await updatePetaPin(blok, editPin, data);
    showToast(savedMessage(status, 'Pin diperbarui'), 'success');
  }
  async function handleDeletePin() {
    if (!editPin || !blok) return;
    const status = await deletePetaPin(blok, editPin);
    showToast(savedMessage(status, 'Pin dihapus'), 'success');
  }
  async function handleToggleLock() {
    if (!blok) return;
    try {
      const status = await setPetaBlokLock(blok, !blokLocked);
      showToast(savedMessage(status, blokLocked ? 'Blok dibuka untuk edit' : 'Blok dikunci — mapping selesai'), 'success');
    } catch {
      showToast('Gagal mengubah status kunci.', 'danger');
    }
  }

  // Records terkait dengan pin yang sedang diklik
  const popupRecords = selectedPin
    ? allRecords.filter((r) => selectedPin.nops.includes(r.nop))
    : [];

  const loadError = bloksError ?? pinsError;
  if (loadError) {
    return (
      <AppShell>
        <LoadError error={loadError} onRetry={() => { retryBloks(); retryPins(); }} />
      </AppShell>
    );
  }

  if (!blok && !bloksLoading) {
    return (
      <AppShell>
        <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--c-t4)' }}>
          <AlertTriangle size={40} style={{ opacity: 0.3, marginBottom: 12 }} />
          <p>Blok tidak ditemukan.</p>
          <button onClick={() => router.push(ROUTES.petaBlok)} style={{ marginTop: 12, padding: '8px 20px', borderRadius: 8, background: 'var(--c-navy)', color: 'var(--c-inv)', border: 'none', cursor: 'pointer', fontSize: 14, fontWeight: 600 }}>
            Kembali ke Daftar Blok
          </button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <LockBanner lock={globalLock} />
      <div style={{ paddingBottom: 40 }}>

        {/* Header */}
        <div style={{ padding: '16px 0 12px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button
            onClick={() => router.push(ROUTES.petaBlok)}
            aria-label="Kembali ke daftar blok"
            style={{ width: 'var(--touch)', height: 'var(--touch)', borderRadius: 8, background: 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: 'var(--c-t2)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
          >
            <ArrowLeft size={18} />
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--c-t1)', margin: 0 }}>
              {blok?.nama ?? '...'}
            </h1>
            <p style={{ fontSize: 13, color: 'var(--c-t3)', margin: '2px 0 0' }}>
              {pins.length} pin · {isLocked ? 'Terkunci' : 'Terbuka'}
            </p>
          </div>
          {/* Tombol Lock/Unlock */}
          {!globalLock.isLocked && <button
            onClick={handleToggleLock}
            style={{
              height: 'var(--touch)', padding: '0 14px', borderRadius: 8,
              background: blokLocked ? 'var(--c-ok-soft)' : 'var(--c-surface-2)',
              border: '1px solid var(--c-border)',
              color: blokLocked ? 'var(--c-ok)' : 'var(--c-t2)',
              fontSize: 13, fontWeight: 600, cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: 6,
            }}
          >
            {blokLocked ? <><Unlock size={13} />Buka Kunci</> : <><Lock size={13} />Kunci Blok</>}
          </button>}
        </div>

        {/* Toolbar */}
        {!isLocked && imgSrc && (
          <div style={{
            display: 'flex', gap: 10, padding: '8px 12px',
            background: 'var(--c-surface-2)', borderRadius: 10,
            border: '1px solid var(--c-border)', marginBottom: 12,
            flexWrap: 'wrap', alignItems: 'center',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--c-t3)', fontSize: 13 }}>
              <Info size={14} />
              {addModeOn ? 'Mode pasang pin aktif — tap pada gambar peta untuk letakkan pin.' : 'Tap pin untuk lihat detail, atau aktifkan mode pasang pin.'}
            </div>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
              <button
                onClick={() => fileInputRef.current?.click()}
                style={{
                  height: 'var(--touch)', padding: '0 12px', borderRadius: 8,
                  background: 'transparent', border: '1px solid var(--c-border)',
                  color: 'var(--c-t2)', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 6,
                }}
              >
                <Upload size={13} />Ganti Foto
              </button>
              <button
                onClick={() => setAddModeOn((v) => !v)}
                style={{
                  height: 'var(--touch)', padding: '0 14px', borderRadius: 8,
                  background: addModeOn ? 'var(--c-warn-solid)' : 'var(--c-navy)',
                  border: 'none',
                  color: 'var(--c-inv)', fontSize: 13, fontWeight: 700, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 6,
                }}
              >
                <MapPin size={13} />
                {addModeOn ? 'Selesai Pasang Pin' : 'Pasang Pin'}
              </button>
            </div>
          </div>
        )}

        {/* Area gambar peta */}
        <div
          ref={imgContainerRef}
          onClick={handleImageClick}
          style={{
            position: 'relative',
            background: 'var(--c-surface-2)',
            border: '1px solid var(--c-border)',
            borderRadius: 12,
            overflow: 'hidden',
            cursor: addModeOn && !isLocked && imgSrc ? 'crosshair' : 'default',
            minHeight: imgLoading ? 300 : undefined,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          {/* Loading state */}
          {imgLoading && (
            <div style={{ padding: 40, color: 'var(--c-t4)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
              <Loader size={28} style={{ animation: 'spin 1s linear infinite' }} />
              <span style={{ fontSize: 14 }}>Memuat gambar peta...</span>
            </div>
          )}

          {/* Upload state */}
          {uploading && (
            <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12, zIndex: zIndex.raised }}>
              <Loader size={32} color="white" style={{ animation: 'spin 1s linear infinite' }} />
              <span style={{ color: 'white', fontSize: 15, fontWeight: 600 }}>Mengompresi & menyimpan...</span>
            </div>
          )}

          {/* Empty upload prompt */}
          {!imgLoading && !imgSrc && (
            <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--c-t4)' }}>
              <Upload size={40} style={{ opacity: 0.3, marginBottom: 12 }} />
              <p style={{ fontSize: 15, fontWeight: 600, marginBottom: 6, color: 'var(--c-t3)' }}>
                Belum ada gambar peta blok
              </p>
              <p style={{ fontSize: 13, marginBottom: 20 }}>
                Upload foto atau scan dari buku besar peta blok fisik.
              </p>
              {!isLocked && (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    height: 44, padding: '0 24px', borderRadius: 'var(--r-sm)',
                    background: 'var(--c-navy)', border: 'none',
                    color: 'var(--c-inv)', fontSize: 14, fontWeight: 700, cursor: 'pointer',
                    display: 'inline-flex', alignItems: 'center', gap: 8,
                  }}
                >
                  <Upload size={16} /> Pilih Foto
                </button>
              )}
            </div>
          )}

          {/* Gambar peta */}
          {!imgLoading && imgSrc && (
            <Image
              src={imgSrc}
              alt={`Peta blok ${blok?.nama ?? ''}`}
              width={1500}
              height={1000}
              unoptimized
              style={{ width: '100%', height: 'auto', display: 'block', userSelect: 'none', pointerEvents: 'none' }}
              priority
            />
          )}

          {/* Pin overlay — hanya tampil saat gambar ada */}
          {!imgLoading && imgSrc && !pinsLoading && pins.map((pin) => (
            <button
              key={pin.id}
              onClick={(e) => {
                e.stopPropagation();
                if (!addModeOn) {
                  if (!isLocked) {
                    setEditPin(pin);
                  } else {
                    setSelectedPin(pin);
                  }
                }
              }}
              aria-label={`Pin nomor ${pin.angkaPeta}`}
              title={`Nomor ${pin.angkaPeta}${pin.nops.length > 0 ? ` · ${pin.nops.length} data DHKP` : ''}`}
              style={{
                position: 'absolute',
                left: `${pin.xPct}%`,
                top:  `${pin.yPct}%`,
                transform: 'translate(-50%, -100%)',
                width: 44, height: 44,
                display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
                background: 'transparent', border: 'none', padding: 0,
                cursor: 'pointer',
                zIndex: zIndex.raised,
              }}
            >
              <span style={{
                width: 28, height: 28,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: pin.nops.length > 0 ? 'var(--c-navy)' : 'var(--c-warn-solid)',
                color: 'var(--c-inv)',
                border: '2px solid var(--c-inv)',
                borderRadius: '50% 50% 50% 0',
                fontSize: 10, fontWeight: 800,
                boxShadow: '0 2px 8px rgba(0,0,0,0.35)',
              }}>
                {pin.angkaPeta > 99 ? '99+' : pin.angkaPeta}
              </span>
            </button>
          ))}
        </div>

        {/* Info legenda pin */}
        {imgSrc && (
          <div style={{ display: 'flex', gap: 16, marginTop: 10, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--c-t3)' }}>
              <div style={{ width: 14, height: 14, borderRadius: '50%', background: 'var(--c-navy)' }} />
              Pin terhubung ke DHKP
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--c-t3)' }}>
              <div style={{ width: 14, height: 14, borderRadius: '50%', background: 'var(--c-warn)' }} />
              Pin belum dihubungkan
            </div>
            {!isLocked && (
              <div style={{ fontSize: 12, color: 'var(--c-t4)', marginLeft: 'auto' }}>
                {addModeOn ? '✦ Mode pasang pin aktif' : 'Klik pin untuk edit'}
              </div>
            )}
            {isLocked && (
              <div style={{ fontSize: 12, color: 'var(--c-t4)', marginLeft: 'auto' }}>
                Klik pin untuk lihat data DHKP
              </div>
            )}
          </div>
        )}

        {/* Input file tersembunyi */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          style={{ display: 'none' }}
          onChange={handleUpload}
        />
      </div>

      {/* Popup mode: lihat data DHKP (blok terkunci) */}
      {selectedPin && (
        <PinPopup
          pin={selectedPin}
          records={popupRecords}
          onClose={() => setSelectedPin(null)}
        />
      )}

      {/* Form: tambah pin baru */}
      {addCoords && (
        <PinForm
          mode="add"
          xPct={addCoords.xPct}
          yPct={addCoords.yPct}
          allRecords={allRecords}
          onSave={handleAddPin}
          onClose={() => setAddCoords(null)}
          createdBy={userName}
        />
      )}

      {/* Form: edit pin */}
      {editPin && !selectedPin && (
        <PinForm
          mode="edit"
          initialPin={editPin}
          allRecords={allRecords}
          onSave={handleEditPin}
          onDelete={handleDeletePin}
          onClose={() => setEditPin(null)}
          createdBy={userName}
        />
      )}
    </AppShell>
  );
}
