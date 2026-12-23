/**
 * lib/write.ts
 * Inti penulisan ke Firestore: data dan catatan riwayat dikirim dalam satu
 * batch, dan penyimpanan tidak menunggu server saat koneksi terputus.
 */

import { collection, doc, serverTimestamp, WriteBatch } from 'firebase/firestore';
import { auth, db } from './firebase';

/** synced = sudah diterima server; queued = tersimpan di perangkat, menunggu koneksi */
export type WriteStatus = 'synced' | 'queued';

/** Batas tunggu server sebelum perubahan dianggap "menunggu sinkron" */
const SERVER_WAIT_MS = 8000;

type LateErrorListener = (error: unknown) => void;
const lateErrorListeners = new Set<LateErrorListener>();

/** Dipanggil bila perubahan yang sudah "queued" ternyata ditolak server. */
export function onLateWriteError(listener: LateErrorListener): () => void {
  lateErrorListeners.add(listener);
  return () => lateErrorListeners.delete(listener);
}

function reportLateError(error: unknown) {
  lateErrorListeners.forEach((l) => l(error));
}

export function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

export function requireOnline() {
  if (!isOnline()) throw new Error('Tindakan ini membutuhkan koneksi internet.');
}

export async function commit(batch: WriteBatch): Promise<WriteStatus> {
  const pending = batch.commit();
  if (!isOnline()) {
    pending.catch(reportLateError);
    return 'queued';
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<'queued'>((resolve) => {
    timer = setTimeout(() => resolve('queued'), SERVER_WAIT_MS);
  });
  try {
    const result = await Promise.race([pending.then(() => 'synced' as const), slow]);
    if (result === 'queued') pending.catch(reportLateError);
    return result;
  } finally {
    clearTimeout(timer);
  }
}

export function savedMessage(status: WriteStatus, message: string): string {
  return status === 'synced'
    ? message
    : `${message} — tersimpan di perangkat, dikirim saat koneksi pulih`;
}

export type LogValue = string | number | boolean;

export interface LogEntry {
  recordId: string;
  tahun: number;
  /** Nama wajib pajak, atau nama objek lain yang diubah (NOP histori, nama blok) */
  namaWajibPajak: string;
  field: string;
  nilaiLama: LogValue;
  nilaiBaru: LogValue;
}

export function currentEmail(): string {
  const email = auth.currentUser?.email;
  if (!email) throw new Error('Sesi login berakhir. Silakan masuk kembali.');
  return email;
}

/** Tambahkan catatan riwayat ke batch. Aturan Firestore memeriksa editedBy & editedAt. */
export function addLog(batch: WriteBatch, entry: LogEntry) {
  batch.set(doc(collection(db, 'changelog')), {
    ...entry,
    editedBy: currentEmail(),
    editedAt: serverTimestamp(),
  });
}
