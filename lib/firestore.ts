import {
  collection,
  doc,
  getDocs,
  getDocsFromServer,
  getDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  increment,
  DocumentReference,
  WriteBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { todayISO } from './format';
import { historiDocId } from './ids';
import { diffRecord, FIELD_LABELS, normalizeRecord, pickRecordData, RecordData } from './record';
import type { PlanRow } from './importData';
import { addLog, commit, currentEmail, requireOnline, WriteStatus } from './write';
import { DHKPRecord, GlobalLock, AppInfo, PetaBlok, PetaPin, HistoriTanah, HistoriEntri } from '@/types';

export type OnError = (error: Error) => void;

/** Batas operasi per batch (limit Firestore 500) */
const MAX_OPS = 400;

const recordsRef = (tahun: number) => collection(db, 'dhkp', String(tahun), 'records');
const recordRef = (tahun: number, id: string) => doc(db, 'dhkp', String(tahun), 'records', id);
const tahunIni = () => new Date().getFullYear();

// ── DHKP Records ────────────────────────────────────────────
export function subscribeDHKP(
  tahun: number,
  callback: (records: DHKPRecord[]) => void,
  onError?: OnError,
): () => void {
  const q = query(recordsRef(tahun), orderBy('nomor', 'asc'));
  return onSnapshot(
    q,
    (snap) => callback(snap.docs.map((d) => normalizeRecord(d.id, d.data()))),
    onError,
  );
}

export async function getDHKP(tahun: number): Promise<DHKPRecord[]> {
  const snap = await getDocs(query(recordsRef(tahun), orderBy('nomor', 'asc')));
  return snap.docs.map((d) => normalizeRecord(d.id, d.data()));
}

export function addRecord(tahun: number, data: RecordData): Promise<WriteStatus> {
  const batch = writeBatch(db);
  const ref = doc(recordsRef(tahun));
  batch.set(ref, { ...data, tahun, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  addLog(batch, {
    recordId: ref.id, tahun, namaWajibPajak: data.namaWajibPajak,
    field: 'Tambah Data', nilaiLama: '', nilaiBaru: 'Data baru ditambahkan',
  });
  return commit(batch);
}

/** Hanya field yang berubah yang ditulis, masing-masing dengan catatan riwayat. */
export function updateRecord(
  tahun: number,
  before: DHKPRecord,
  data: Partial<RecordData>,
): Promise<WriteStatus> {
  const changes = diffRecord(before, data);
  if (changes.length === 0) return Promise.resolve('synced');
  const batch = writeBatch(db);
  batch.update(recordRef(tahun, before.id), {
    ...Object.fromEntries(changes.map((c) => [c.field, c.to])),
    updatedAt: serverTimestamp(),
  });
  for (const c of changes) {
    addLog(batch, {
      recordId: before.id, tahun, namaWajibPajak: before.namaWajibPajak,
      field: FIELD_LABELS[c.field], nilaiLama: c.from, nilaiBaru: c.to,
    });
  }
  return commit(batch);
}

export function deleteRecord(tahun: number, record: DHKPRecord): Promise<WriteStatus> {
  const batch = writeBatch(db);
  batch.delete(recordRef(tahun, record.id));
  addLog(batch, {
    recordId: record.id, tahun, namaWajibPajak: record.namaWajibPajak,
    field: 'Hapus Data',
    nilaiLama: `No. ${record.nomor} · ${record.nop} · Rp ${record.pajakTerhutang.toLocaleString('id-ID')}`,
    nilaiBaru: 'DATA DIHAPUS',
  });
  return commit(batch);
}

/** Kesalahan operasi bertahap: `done` = jumlah data yang sudah terlanjur tersimpan. */
export class PartialWriteError extends Error {
  constructor(public done: number, cause: unknown) {
    super(`Berhenti setelah ${done} data tersimpan`, { cause });
    this.name = 'PartialWriteError';
  }
}

export interface BatchResult {
  done: number;
  status: WriteStatus;
}

/** Jalankan item dalam beberapa batch berurutan sesuai jumlah operasinya. */
async function commitInChunks<T>(
  items: T[],
  opsOf: (item: T) => number,
  write: (batch: WriteBatch, item: T) => void,
  onProgress?: (done: number) => void,
): Promise<BatchResult> {
  let done = 0;
  let status: WriteStatus = 'synced';
  while (done < items.length) {
    const batch = writeBatch(db);
    let ops = 0;
    let count = 0;
    while (done + count < items.length && (count === 0 || ops + opsOf(items[done + count]) <= MAX_OPS)) {
      ops += opsOf(items[done + count]);
      write(batch, items[done + count]);
      count++;
    }
    try {
      if ((await commit(batch)) === 'queued') status = 'queued';
    } catch (error) {
      throw new PartialWriteError(done, error);
    }
    done += count;
    onProgress?.(done);
  }
  return { done, status };
}

/** Tandai lunas banyak data. Data yang sudah lunas dilewati. */
export function bulkMarkLunas(tahun: number, records: DHKPRecord[]): Promise<BatchResult> {
  const tanggalBayar = todayISO();
  return commitInChunks(
    records.filter((r) => !r.statusLunas),
    () => 2,
    (batch, record) => {
      batch.update(recordRef(tahun, record.id), {
        statusLunas: true, tanggalBayar, updatedAt: serverTimestamp(),
      });
      addLog(batch, {
        recordId: record.id, tahun, namaWajibPajak: record.namaWajibPajak,
        field: 'Status Lunas (Massal)', nilaiLama: false, nilaiBaru: true,
      });
    },
  );
}

/** Terapkan rencana impor (baris "baru" dan "ubah" saja). */
export async function applyImport(
  tahun: number,
  plan: PlanRow[],
  onProgress?: (done: number) => void,
): Promise<BatchResult> {
  requireOnline();
  return commitInChunks(
    plan.filter((p) => p.action === 'baru' || p.action === 'ubah'),
    (p) => (p.action === 'baru' ? 2 : 1 + p.changes.length),
    (batch, p) => {
      if (p.action === 'baru') {
        const ref = doc(recordsRef(tahun));
        batch.set(ref, { ...p.data, tahun, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        addLog(batch, {
          recordId: ref.id, tahun, namaWajibPajak: p.nama,
          field: 'Tambah Data', nilaiLama: '', nilaiBaru: 'Impor Excel',
        });
        return;
      }
      batch.update(recordRef(tahun, p.id!), { ...p.data, updatedAt: serverTimestamp() });
      for (const c of p.changes) {
        addLog(batch, {
          recordId: p.id!, tahun, namaWajibPajak: p.nama,
          field: FIELD_LABELS[c.field], nilaiLama: c.from, nilaiBaru: c.to,
        });
      }
    },
    onProgress,
  );
}

/**
 * Salin data wajib pajak ke tahun baru: status lunas, tanggal bayar, dan
 * perubahan pajak dikosongkan. Hanya bila tahun tujuan masih kosong.
 * ID dokumen sama dengan sumbernya sehingga tidak bisa tergandakan.
 */
export async function copyYear(fromTahun: number, toTahun: number): Promise<BatchResult> {
  requireOnline();
  const target = await getDocsFromServer(recordsRef(toTahun));
  if (!target.empty) throw new Error(`Tahun ${toTahun} sudah berisi data.`);
  const source = (await getDocsFromServer(recordsRef(fromTahun))).docs.map((d) =>
    normalizeRecord(d.id, d.data()),
  );
  if (source.length === 0) throw new Error(`Tidak ada data tahun ${fromTahun} untuk disalin.`);

  const result = await commitInChunks(
    source,
    () => 1,
    (batch, r) => {
      batch.set(recordRef(toTahun, r.id), {
        ...pickRecordData(r),
        statusLunas: false, tanggalBayar: '', perubahanPajak: 0,
        tahun: toTahun, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
    },
  );
  const batch = writeBatch(db);
  addLog(batch, {
    recordId: 'salin-tahun', tahun: toTahun, namaWajibPajak: `${result.done} data`,
    field: 'Salin Data Tahun', nilaiLama: fromTahun, nilaiBaru: toTahun,
  });
  await commit(batch);
  return result;
}

// ── Global Lock ──────────────────────────────────────────────
export function subscribeGlobalLock(callback: (lock: GlobalLock) => void, onError?: OnError): () => void {
  return onSnapshot(
    doc(db, 'settings', 'globalLock'),
    (snap) => callback(snap.exists() ? (snap.data() as GlobalLock) : { isLocked: false, lockedBy: '' }),
    onError,
  );
}

export function setGlobalLock(isLocked: boolean): Promise<WriteStatus> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'settings', 'globalLock'), {
    isLocked, lockedBy: currentEmail(), lockedAt: serverTimestamp(),
  });
  addLog(batch, {
    recordId: 'globalLock', tahun: tahunIni(), namaWajibPajak: 'Semua data', field: 'Kunci Data',
    nilaiLama: isLocked ? 'Terbuka' : 'Terkunci', nilaiBaru: isLocked ? 'Terkunci' : 'Terbuka',
  });
  return commit(batch);
}

// ── App Info ─────────────────────────────────────────────────
export async function getAppInfo(): Promise<AppInfo | null> {
  const snap = await getDoc(doc(db, 'settings', 'appInfo'));
  return snap.exists() ? (snap.data() as AppInfo) : null;
}

export function updateAppInfo(data: AppInfo): Promise<WriteStatus> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'settings', 'appInfo'), data, { merge: true });
  addLog(batch, {
    recordId: 'appInfo', tahun: tahunIni(), namaWajibPajak: 'Pengaturan',
    field: 'Informasi Desa', nilaiLama: '', nilaiBaru: 'Diperbarui',
  });
  return commit(batch);
}

// ── Peta Blok ────────────────────────────────────────────────
const blokRef = (blokId: string) => doc(db, 'petaBlok', blokId);
const pinRef = (blokId: string, pinId: string) => doc(db, 'petaBlok', blokId, 'pins', pinId);
const imageRef = (blokId: string) => doc(db, 'petaBlok', blokId, 'imageData', 'main');

function petaLog(
  batch: WriteBatch,
  blok: Pick<PetaBlok, 'id' | 'nama'>,
  field: string,
  nilaiLama: string,
  nilaiBaru: string,
) {
  addLog(batch, {
    recordId: `peta:${blok.id}`, tahun: tahunIni(), namaWajibPajak: blok.nama, field, nilaiLama, nilaiBaru,
  });
}

export function subscribePetaBlok(callback: (bloks: PetaBlok[]) => void, onError?: OnError): () => void {
  const q = query(collection(db, 'petaBlok'), orderBy('nama', 'asc'));
  return onSnapshot(q, (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PetaBlok))), onError);
}

export function subscribePetaPin(blokId: string, callback: (pins: PetaPin[]) => void, onError?: OnError): () => void {
  const q = query(collection(db, 'petaBlok', blokId, 'pins'), orderBy('angkaPeta', 'asc'));
  return onSnapshot(q, (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PetaPin))), onError);
}

export async function addPetaBlok(nama: string, createdBy: string): Promise<{ id: string; status: WriteStatus }> {
  const batch = writeBatch(db);
  const ref = doc(collection(db, 'petaBlok'));
  batch.set(ref, {
    nama, isLocked: false, hasImage: false, pinCount: 0, createdBy,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  petaLog(batch, { id: ref.id, nama }, 'Tambah Blok Peta', '', nama);
  return { id: ref.id, status: await commit(batch) };
}

export function renamePetaBlok(blok: PetaBlok, nama: string): Promise<WriteStatus> {
  const batch = writeBatch(db);
  batch.update(blokRef(blok.id), { nama, updatedAt: serverTimestamp() });
  petaLog(batch, blok, 'Nama Blok Peta', blok.nama, nama);
  return commit(batch);
}

export function setPetaBlokLock(blok: PetaBlok, isLocked: boolean): Promise<WriteStatus> {
  const batch = writeBatch(db);
  batch.update(blokRef(blok.id), { isLocked, updatedAt: serverTimestamp() });
  petaLog(batch, blok, 'Kunci Blok Peta', isLocked ? 'Terbuka' : 'Terkunci', isLocked ? 'Terkunci' : 'Terbuka');
  return commit(batch);
}

/** Hapus semua dokumen anak, lalu dokumen induk beserta catatannya di batch terakhir. */
async function deleteTree(
  children: DocumentReference[],
  finish: (batch: WriteBatch) => void,
): Promise<WriteStatus> {
  let rest = children;
  while (rest.length > MAX_OPS - 10) {
    const batch = writeBatch(db);
    rest.slice(0, MAX_OPS).forEach((ref) => batch.delete(ref));
    await commit(batch);
    rest = rest.slice(MAX_OPS);
  }
  const batch = writeBatch(db);
  rest.forEach((ref) => batch.delete(ref));
  finish(batch);
  return commit(batch);
}

export async function deletePetaBlok(blok: PetaBlok): Promise<WriteStatus> {
  requireOnline();
  const pins = await getDocsFromServer(collection(db, 'petaBlok', blok.id, 'pins'));
  return deleteTree(pins.docs.map((d) => d.ref), (batch) => {
    batch.delete(imageRef(blok.id));
    batch.delete(blokRef(blok.id));
    petaLog(batch, blok, 'Hapus Blok Peta', blok.nama, 'DATA DIHAPUS');
  });
}

export function savePetaBlokImage(
  blok: PetaBlok,
  dataUrl: string,
  sizeKB: number,
  originalName: string,
): Promise<WriteStatus> {
  const batch = writeBatch(db);
  batch.set(imageRef(blok.id), { data: dataUrl, sizeKB, originalName, uploadedAt: serverTimestamp() });
  batch.update(blokRef(blok.id), { hasImage: true, updatedAt: serverTimestamp() });
  petaLog(batch, blok, 'Gambar Peta', '', originalName);
  return commit(batch);
}

export async function getPetaBlokImage(blokId: string): Promise<string | null> {
  const snap = await getDoc(imageRef(blokId));
  return snap.exists() ? (snap.data() as { data: string }).data : null;
}

type PinData = Omit<PetaPin, 'id' | 'createdAt' | 'updatedAt'>;

const ringkasPin = (p: Pick<PetaPin, 'angkaPeta' | 'nops'>) => `Pin ${p.angkaPeta}: ${p.nops.join(', ') || '-'}`;

export function addPetaPin(blok: PetaBlok, pin: PinData): Promise<WriteStatus> {
  const batch = writeBatch(db);
  batch.set(doc(collection(db, 'petaBlok', blok.id, 'pins')), {
    ...pin, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  batch.update(blokRef(blok.id), { pinCount: increment(1), updatedAt: serverTimestamp() });
  petaLog(batch, blok, 'Tambah Pin', '', ringkasPin(pin));
  return commit(batch);
}

export function updatePetaPin(blok: PetaBlok, before: PetaPin, data: PinData): Promise<WriteStatus> {
  const batch = writeBatch(db);
  // Pembuat pin tidak diganti
  batch.update(pinRef(blok.id, before.id), {
    xPct: data.xPct, yPct: data.yPct, angkaPeta: data.angkaPeta, nops: data.nops, catatan: data.catatan,
    updatedAt: serverTimestamp(),
  });
  petaLog(batch, blok, 'Ubah Pin', ringkasPin(before), ringkasPin(data));
  return commit(batch);
}

export function deletePetaPin(blok: PetaBlok, pin: PetaPin): Promise<WriteStatus> {
  const batch = writeBatch(db);
  batch.delete(pinRef(blok.id, pin.id));
  batch.update(blokRef(blok.id), { pinCount: increment(-1), updatedAt: serverTimestamp() });
  petaLog(batch, blok, 'Hapus Pin', ringkasPin(pin), 'DATA DIHAPUS');
  return commit(batch);
}

// ── Histori Tanah ────────────────────────────────────────────
const historiRef = (nop: string) => doc(db, 'historiTanah', historiDocId(nop));
const entriRef = (nop: string) => collection(db, 'historiTanah', historiDocId(nop), 'entri');
const entriDoc = (nop: string, id: string) => doc(db, 'historiTanah', historiDocId(nop), 'entri', id);

function historiLog(batch: WriteBatch, nop: string, field: string, nilaiLama: string, nilaiBaru: string) {
  addLog(batch, {
    recordId: `histori:${nop}`, tahun: tahunIni(), namaWajibPajak: nop, field, nilaiLama, nilaiBaru,
  });
}

type EntriData = Omit<HistoriEntri, 'id' | 'createdAt' | 'updatedAt'>;

function ringkasEntri(e: EntriData): string {
  return `${e.namaPemilik} (${e.tahunMulai}–${e.tahunBerakhir || 'sekarang'}), ${e.luas?.nilai} ${e.luas?.satuan}, ${e.peralihan?.jenis}`;
}

export function subscribeHistoriTanah(callback: (list: HistoriTanah[]) => void, onError?: OnError): () => void {
  const q = query(collection(db, 'historiTanah'), orderBy('nop', 'asc'));
  return onSnapshot(q, (snap) => callback(snap.docs.map((d) => d.data() as HistoriTanah)), onError);
}

export function subscribeHistoriEntri(nop: string, callback: (entri: HistoriEntri[]) => void, onError?: OnError): () => void {
  const q = query(entriRef(nop), orderBy('urutan', 'asc'));
  return onSnapshot(q, (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as HistoriEntri))), onError);
}

export class HistoriExistsError extends Error {
  constructor(public nop: string) {
    super(`Histori untuk NOP ${nop} sudah ada.`);
    this.name = 'HistoriExistsError';
  }
}

/** Buat dokumen histori baru. Tidak pernah menimpa yang sudah ada. */
export async function createHistoriTanah(data: Omit<HistoriTanah, 'createdAt' | 'updatedAt'>): Promise<WriteStatus> {
  requireOnline();
  if ((await getDoc(historiRef(data.nop))).exists()) throw new HistoriExistsError(data.nop);
  const batch = writeBatch(db);
  batch.set(historiRef(data.nop), { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  historiLog(batch, data.nop, 'Tambah Histori', '', 'Dokumen histori dibuat');
  return commit(batch);
}

type HeaderData = Pick<HistoriTanah, 'nomorLetterC' | 'nomorPersil' | 'kelasLahan'>;

const ringkasHeader = (h: HeaderData) =>
  `C: ${h.nomorLetterC || '-'} · Persil: ${h.nomorPersil || '-'} · Kelas: ${h.kelasLahan || '-'}`;

export function updateHistoriHeader(before: HistoriTanah, data: HeaderData): Promise<WriteStatus> {
  const batch = writeBatch(db);
  batch.update(historiRef(before.nop), { ...data, updatedAt: serverTimestamp() });
  historiLog(batch, before.nop, 'Info Tanah', ringkasHeader(before), ringkasHeader(data));
  return commit(batch);
}

export function setHistoriLock(header: HistoriTanah, isLocked: boolean): Promise<WriteStatus> {
  const batch = writeBatch(db);
  batch.update(historiRef(header.nop), { isLocked, updatedAt: serverTimestamp() });
  historiLog(batch, header.nop, 'Kunci Histori', isLocked ? 'Terbuka' : 'Terkunci', isLocked ? 'Terkunci' : 'Terbuka');
  return commit(batch);
}

export async function deleteHistoriTanah(nop: string): Promise<WriteStatus> {
  requireOnline();
  const entri = await getDocsFromServer(entriRef(nop));
  return deleteTree(entri.docs.map((d) => d.ref), (batch) => {
    batch.delete(historiRef(nop));
    historiLog(batch, nop, 'Hapus Histori', `${entri.size} entri`, 'DATA DIHAPUS');
  });
}

export function addHistoriEntri(nop: string, entri: EntriData): Promise<WriteStatus> {
  const batch = writeBatch(db);
  batch.set(doc(entriRef(nop)), { ...entri, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  historiLog(batch, nop, 'Tambah Entri Histori', '', ringkasEntri(entri));
  return commit(batch);
}

export function updateHistoriEntri(nop: string, before: HistoriEntri, data: EntriData): Promise<WriteStatus> {
  const batch = writeBatch(db);
  batch.update(entriDoc(nop, before.id), {
    urutan: data.urutan,
    namaPemilik: data.namaPemilik,
    namaWajibPajak: data.namaWajibPajak,
    namaPengelola: data.namaPengelola,
    statusPengelola: data.statusPengelola,
    tahunMulai: data.tahunMulai,
    tahunBerakhir: data.tahunBerakhir,
    luas: data.luas,
    peralihan: data.peralihan,
    editedBy: data.editedBy,
    updatedAt: serverTimestamp(),
  });
  historiLog(batch, nop, 'Ubah Entri Histori', ringkasEntri(before), ringkasEntri(data));
  return commit(batch);
}

export function deleteHistoriEntri(nop: string, entri: HistoriEntri): Promise<WriteStatus> {
  const batch = writeBatch(db);
  batch.delete(entriDoc(nop, entri.id));
  historiLog(batch, nop, 'Hapus Entri Histori', ringkasEntri(entri), 'DATA DIHAPUS');
  return commit(batch);
}

/** Ambil satu dokumen histori (untuk cetak) */
export async function getHistoriTanah(nop: string): Promise<{ header: HistoriTanah; entri: HistoriEntri[] } | null> {
  const headerSnap = await getDoc(historiRef(nop));
  if (!headerSnap.exists()) return null;
  const entriSnap = await getDocs(query(entriRef(nop), orderBy('urutan', 'asc')));
  return {
    header: headerSnap.data() as HistoriTanah,
    entri: entriSnap.docs.map((d) => ({ id: d.id, ...d.data() } as HistoriEntri)),
  };
}
