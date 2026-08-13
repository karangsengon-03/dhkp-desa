import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { todayISO } from './format';
import { DHKPRecord, GlobalLock, AppInfo, PetaBlok, PetaPin, HistoriTanah, HistoriEntri } from '@/types';

// ── DHKP Records ────────────────────────────────────────────
export function subscribeDHKP(tahun: number, callback: (records: DHKPRecord[]) => void): () => void {
  const ref = collection(db, 'dhkp', String(tahun), 'records');
  const q = query(ref, orderBy('nomor', 'asc'));
  return onSnapshot(q, (snap) => {
    const records: DHKPRecord[] = snap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    } as DHKPRecord));
    callback(records);
  });
}

export async function getDHKP(tahun: number): Promise<DHKPRecord[]> {
  const ref = collection(db, 'dhkp', String(tahun), 'records');
  const q = query(ref, orderBy('nomor', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as DHKPRecord));
}

export async function addRecord(tahun: number, data: Omit<DHKPRecord, 'id'>): Promise<string> {
  const ref = collection(db, 'dhkp', String(tahun), 'records');
  const docRef = await addDoc(ref, {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateRecord(
  tahun: number,
  id: string,
  data: Partial<DHKPRecord>
): Promise<void> {
  const ref = doc(db, 'dhkp', String(tahun), 'records', id);
  await updateDoc(ref, { ...data, updatedAt: serverTimestamp() });
}

export async function deleteRecord(tahun: number, id: string): Promise<void> {
  const ref = doc(db, 'dhkp', String(tahun), 'records', id);
  await deleteDoc(ref);
}

/**
 * Tandai lunas beberapa record sekaligus dalam satu operasi.
 *
 * Per record menulis: (1) update statusLunas+tanggalBayar+updatedAt pada
 * dokumen record, (2) satu entri changelog audit trail — persis meniru
 * updateRecord() + logChange() individual, tapi digabung jadi writeBatch
 * agar atomic per chunk dan jauh lebih efisien daripada N request paralel.
 *
 * Setiap record menghabiskan ~3 slot operasi batch (update field,
 * serverTimestamp transform dihitung terpisah, plus 1 create changelog),
 * jadi dipecah per 150 record — margin aman jauh di bawah limit 500
 * operasi/batch Firestore.
 */
export async function bulkMarkLunas(
  tahun: number,
  records: Pick<DHKPRecord, 'id' | 'namaWajibPajak' | 'statusLunas' | 'tanggalBayar'>[],
  editedBy: string,
): Promise<void> {
  const CHUNK_SIZE = 150;
  const tanggalBayar = todayISO();

  for (let i = 0; i < records.length; i += CHUNK_SIZE) {
    const chunk = records.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);

    for (const record of chunk) {
      const recordRef = doc(db, 'dhkp', String(tahun), 'records', record.id);
      batch.update(recordRef, {
        statusLunas: true,
        tanggalBayar,
        updatedAt: serverTimestamp(),
      });

      const changelogRef = doc(collection(db, 'changelog'));
      batch.set(changelogRef, {
        recordId: record.id,
        tahun,
        namaWajibPajak: record.namaWajibPajak,
        editedBy,
        field: 'Status Lunas (Massal)',
        nilaiLama: record.statusLunas,
        nilaiBaru: true,
        editedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  }
}

// ── Global Lock ──────────────────────────────────────────────
export function subscribeGlobalLock(callback: (lock: GlobalLock) => void): () => void {
  const ref = doc(db, 'settings', 'globalLock');
  return onSnapshot(ref, (snap) => {
    if (snap.exists()) {
      callback(snap.data() as GlobalLock);
    } else {
      callback({ isLocked: false, lockedBy: '', lockedAt: undefined });
    }
  });
}

export async function setGlobalLock(isLocked: boolean, lockedBy: string): Promise<void> {
  const ref = doc(db, 'settings', 'globalLock');
  await updateDoc(ref, { isLocked, lockedBy, lockedAt: serverTimestamp() }).catch(async () => {
    const { setDoc } = await import('firebase/firestore');
    await setDoc(ref, { isLocked, lockedBy, lockedAt: serverTimestamp() });
  });
}

// ── App Info ─────────────────────────────────────────────────
export async function getAppInfo(): Promise<AppInfo | null> {
  const ref = doc(db, 'settings', 'appInfo');
  const snap = await getDoc(ref);
  return snap.exists() ? (snap.data() as AppInfo) : null;
}

export async function updateAppInfo(data: Partial<AppInfo>): Promise<void> {
  const ref = doc(db, 'settings', 'appInfo');
  const { setDoc } = await import('firebase/firestore');
  await setDoc(ref, data, { merge: true });
}

// Re-export dari changelog agar bisa diimport dari satu tempat
export { getChangelog, logChange } from '@/lib/changelog';

// ── Peta Blok ────────────────────────────────────────────────

/** Subscribe ke daftar semua blok (real-time) */
export function subscribePetaBlok(callback: (bloks: PetaBlok[]) => void): () => void {
  const ref = collection(db, 'petaBlok');
  const q   = query(ref, orderBy('nama', 'asc'));
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PetaBlok)));
  });
}

/** Subscribe ke pin dalam satu blok (real-time) */
export function subscribePetaPin(blokId: string, callback: (pins: PetaPin[]) => void): () => void {
  const ref = collection(db, 'petaBlok', blokId, 'pins');
  const q   = query(ref, orderBy('angkaPeta', 'asc'));
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PetaPin)));
  });
}

/** Buat blok baru (tanpa gambar) */
export async function addPetaBlok(nama: string, createdBy: string): Promise<string> {
  const ref    = collection(db, 'petaBlok');
  const docRef = await addDoc(ref, {
    nama, isLocked: false, hasImage: false, pinCount: 0, createdBy,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

/** Update metadata blok */
export async function updatePetaBlok(blokId: string, data: Partial<Omit<PetaBlok, 'id'>>): Promise<void> {
  const ref = doc(db, 'petaBlok', blokId);
  await updateDoc(ref, { ...data, updatedAt: serverTimestamp() });
}

/** Hapus blok beserta gambar dan semua pin-nya */
export async function deletePetaBlok(blokId: string): Promise<void> {
  // Hapus semua pin
  const pinsSnap = await getDocs(collection(db, 'petaBlok', blokId, 'pins'));
  const batch    = writeBatch(db);
  pinsSnap.docs.forEach((d) => batch.delete(d.ref));
  // Hapus dokumen gambar
  batch.delete(doc(db, 'petaBlok', blokId, 'imageData', 'main'));
  // Hapus dokumen blok
  batch.delete(doc(db, 'petaBlok', blokId));
  await batch.commit();
}

/** Simpan base64 gambar ke subcollection imageData/main */
export async function savePetaBlokImage(
  blokId: string,
  dataUrl: string,
  sizeKB: number,
  originalName: string,
): Promise<void> {
  const { setDoc } = await import('firebase/firestore');
  const imageRef   = doc(db, 'petaBlok', blokId, 'imageData', 'main');
  await setDoc(imageRef, {
    data: dataUrl, sizeKB, originalName,
    uploadedAt: serverTimestamp(),
  });
  const blokRef = doc(db, 'petaBlok', blokId);
  await updateDoc(blokRef, { hasImage: true, updatedAt: serverTimestamp() });
}

/** Ambil base64 gambar blok (one-time, tidak real-time karena besar) */
export async function getPetaBlokImage(blokId: string): Promise<string | null> {
  const ref  = doc(db, 'petaBlok', blokId, 'imageData', 'main');
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return (snap.data() as { data: string }).data;
}

/** Tambah pin baru di blok */
export async function addPetaPin(
  blokId: string,
  pin: Omit<PetaPin, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const ref    = collection(db, 'petaBlok', blokId, 'pins');
  const docRef = await addDoc(ref, { ...pin, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  // Update pinCount di blok
  const blokRef  = doc(db, 'petaBlok', blokId);
  const blokSnap = await getDoc(blokRef);
  if (blokSnap.exists()) {
    await updateDoc(blokRef, {
      pinCount: ((blokSnap.data() as PetaBlok).pinCount ?? 0) + 1,
      updatedAt: serverTimestamp(),
    });
  }
  return docRef.id;
}

/** Update pin */
export async function updatePetaPin(
  blokId: string,
  pinId: string,
  data: Partial<Omit<PetaPin, 'id' | 'createdAt'>>,
): Promise<void> {
  const ref = doc(db, 'petaBlok', blokId, 'pins', pinId);
  await updateDoc(ref, { ...data, updatedAt: serverTimestamp() });
}

/** Hapus pin */
export async function deletePetaPin(blokId: string, pinId: string): Promise<void> {
  await deleteDoc(doc(db, 'petaBlok', blokId, 'pins', pinId));
  const blokRef  = doc(db, 'petaBlok', blokId);
  const blokSnap = await getDoc(blokRef);
  if (blokSnap.exists()) {
    const current = (blokSnap.data() as PetaBlok).pinCount ?? 1;
    await updateDoc(blokRef, {
      pinCount: Math.max(0, current - 1),
      updatedAt: serverTimestamp(),
    });
  }
}

// ── Histori Tanah ────────────────────────────────────────────

/** Subscribe ke daftar semua dokumen histori (real-time) */
export function subscribeHistoriTanah(callback: (list: HistoriTanah[]) => void): () => void {
  const ref = collection(db, 'historiTanah');
  const q   = query(ref, orderBy('nop', 'asc'));
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ ...d.data() } as HistoriTanah)));
  });
}

/** Subscribe ke entri dalam satu dokumen histori (real-time) */
export function subscribeHistoriEntri(nop: string, callback: (entri: HistoriEntri[]) => void): () => void {
  const ref = collection(db, 'historiTanah', nop, 'entri');
  const q   = query(ref, orderBy('urutan', 'asc'));
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as HistoriEntri)));
  });
}

/** Buat atau update dokumen histori (upsert berdasarkan NOP) */
export async function upsertHistoriTanah(data: Omit<HistoriTanah, 'createdAt' | 'updatedAt'>): Promise<void> {
  const { setDoc } = await import('firebase/firestore');
  const ref = doc(db, 'historiTanah', data.nop);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    await updateDoc(ref, { ...data, updatedAt: serverTimestamp() });
  } else {
    await setDoc(ref, { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  }
}

/** Hapus dokumen histori beserta semua entrinya */
export async function deleteHistoriTanah(nop: string): Promise<void> {
  const entriSnap = await getDocs(collection(db, 'historiTanah', nop, 'entri'));
  const batch     = writeBatch(db);
  entriSnap.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, 'historiTanah', nop));
  await batch.commit();
}

/** Tambah entri baru ke histori */
export async function addHistoriEntri(
  nop: string,
  entri: Omit<HistoriEntri, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const ref    = collection(db, 'historiTanah', nop, 'entri');
  const docRef = await addDoc(ref, { ...entri, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return docRef.id;
}

/** Update entri */
export async function updateHistoriEntri(
  nop: string,
  entryId: string,
  data: Partial<Omit<HistoriEntri, 'id' | 'createdAt'>>,
): Promise<void> {
  const ref = doc(db, 'historiTanah', nop, 'entri', entryId);
  await updateDoc(ref, { ...data, updatedAt: serverTimestamp() });
}

/** Hapus satu entri */
export async function deleteHistoriEntri(nop: string, entryId: string): Promise<void> {
  await deleteDoc(doc(db, 'historiTanah', nop, 'entri', entryId));
}

/** Ambil satu dokumen histori (untuk print / export) */
export async function getHistoriTanah(nop: string): Promise<{ header: HistoriTanah; entri: HistoriEntri[] } | null> {
  const headerSnap = await getDoc(doc(db, 'historiTanah', nop));
  if (!headerSnap.exists()) return null;
  const header = headerSnap.data() as HistoriTanah;
  const entriSnap = await getDocs(
    query(collection(db, 'historiTanah', nop, 'entri'), orderBy('urutan', 'asc'))
  );
  const entri = entriSnap.docs.map((d) => ({ id: d.id, ...d.data() } as HistoriEntri));
  return { header, entri };
}
