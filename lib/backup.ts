/**
 * lib/backup.ts
 * Cadangan lengkap (JSON) seluruh isi basis data dan pemulihannya.
 *
 * Pemulihan hanya MENAMBAHKAN dokumen yang belum ada — tidak pernah menimpa.
 * Riwayat perubahan ikut dicadangkan tetapi tidak dipulihkan (catatan audit
 * tidak boleh ditulis ulang).
 */

import {
  collection, doc, getDoc, getDocs, getDocsFromServer, setDoc, updateDoc,
  writeBatch, Timestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { normalizeRecord } from './record';
import { semuaTahun } from './years';
import { addLog, commit, requireOnline } from './write';

type Data = Record<string, unknown>;
interface Item { id: string; data: Data }

export interface Backup {
  app: 'dhkp-desa';
  version: 1;
  exportedAt: string;
  dhkp: Record<string, Item[]>;
  historiTanah: (Item & { entri: Item[] })[];
  petaBlok: (Item & { image: Data | null; pins: Item[] })[];
  appInfo: Data | null;
  changelog: Item[];
}

/** Timestamp Firestore ↔ JSON */
export function encodeValue(v: unknown): unknown {
  if (v instanceof Timestamp) return { __ts: [v.seconds, v.nanoseconds] };
  if (Array.isArray(v)) return v.map(encodeValue);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encodeValue(x)]));
  }
  return v;
}

export function decodeValue(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(decodeValue);
  if (v && typeof v === 'object') {
    const ts = (v as { __ts?: [number, number] }).__ts;
    if (ts) return new Timestamp(ts[0], ts[1]);
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, decodeValue(x)]));
  }
  return v;
}

async function items(path: string): Promise<Item[]> {
  const snap = await getDocsFromServer(collection(db, path));
  return snap.docs.map((d) => ({ id: d.id, data: encodeValue(d.data()) as Data }));
}

export async function createBackup(): Promise<Backup> {
  requireOnline();
  const backup: Backup = {
    app: 'dhkp-desa', version: 1, exportedAt: new Date().toISOString(),
    dhkp: {}, historiTanah: [], petaBlok: [], appInfo: null, changelog: [],
  };

  for (const tahun of semuaTahun()) {
    const records = await items(`dhkp/${tahun}/records`);
    if (records.length > 0) backup.dhkp[tahun] = records;
  }
  for (const h of await items('historiTanah')) {
    backup.historiTanah.push({ ...h, entri: await items(`historiTanah/${h.id}/entri`) });
  }
  for (const b of await items('petaBlok')) {
    const image = await getDoc(doc(db, 'petaBlok', b.id, 'imageData', 'main'));
    backup.petaBlok.push({
      ...b,
      image: image.exists() ? (encodeValue(image.data()) as Data) : null,
      pins: await items(`petaBlok/${b.id}/pins`),
    });
  }
  const appInfo = await getDoc(doc(db, 'settings', 'appInfo'));
  if (appInfo.exists()) backup.appInfo = encodeValue(appInfo.data()) as Data;
  backup.changelog = await items('changelog');
  return backup;
}

export function parseBackup(text: string): Backup {
  let data: Partial<Backup>;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Berkas bukan cadangan DHKP yang valid.');
  }
  if (data?.app !== 'dhkp-desa' || data.version !== 1 || !data.dhkp || !Array.isArray(data.historiTanah) || !Array.isArray(data.petaBlok)) {
    throw new Error('Berkas bukan cadangan DHKP yang valid.');
  }
  return data as Backup;
}

export interface RestoreResult {
  records: number;
  histori: number;
  entri: number;
  blok: number;
  pins: number;
  /** Bagian yang dilewati karena sedang dikunci */
  skippedLocked: string[];
}

const BATCH = 200;

async function createMissing(
  path: string,
  list: Item[],
  prepare: (data: Data) => Data = (d) => d,
): Promise<number> {
  if (list.length === 0) return 0;
  const existing = new Set((await getDocs(collection(db, path))).docs.map((d) => d.id));
  const missing = list.filter((item) => !existing.has(item.id));
  for (let i = 0; i < missing.length; i += BATCH) {
    const batch = writeBatch(db);
    for (const item of missing.slice(i, i + BATCH)) {
      batch.set(doc(db, path, item.id), prepare(decodeValue(item.data) as Data));
    }
    await commit(batch);
  }
  return missing.length;
}

export async function restoreBackup(backup: Backup): Promise<RestoreResult> {
  requireOnline();
  const result: RestoreResult = { records: 0, histori: 0, entri: 0, blok: 0, pins: 0, skippedLocked: [] };

  if (backup.appInfo && !(await getDoc(doc(db, 'settings', 'appInfo'))).exists()) {
    await setDoc(doc(db, 'settings', 'appInfo'), decodeValue(backup.appInfo) as Data);
  }

  for (const [tahun, records] of Object.entries(backup.dhkp)) {
    result.records += await createMissing(`dhkp/${Number(tahun)}/records`, records, (d) => {
      const { id: _id, ...clean } = normalizeRecord('', d);
      void _id;
      return { ...clean, tahun: Number(tahun) };
    });
  }

  for (const h of backup.historiTanah) {
    const ref = doc(db, 'historiTanah', h.id);
    const current = await getDoc(ref);
    if (current.exists() && current.data().isLocked) {
      result.skippedLocked.push(`Histori ${current.data().nop}`);
      continue;
    }
    const header = decodeValue(h.data) as Data;
    if (!current.exists()) {
      await setDoc(ref, { ...header, isLocked: false });
      result.histori++;
    }
    result.entri += await createMissing(`historiTanah/${h.id}/entri`, h.entri);
    if (!current.exists() && header.isLocked) await updateDoc(ref, { isLocked: true });
  }

  for (const b of backup.petaBlok) {
    const ref = doc(db, 'petaBlok', b.id);
    const current = await getDoc(ref);
    if (current.exists() && current.data().isLocked) {
      result.skippedLocked.push(`Blok ${current.data().nama}`);
      continue;
    }
    const blok = decodeValue(b.data) as Data;
    if (!current.exists()) {
      await setDoc(ref, { ...blok, isLocked: false });
      result.blok++;
    }
    const imageRef = doc(db, 'petaBlok', b.id, 'imageData', 'main');
    if (b.image && !(await getDoc(imageRef)).exists()) {
      await setDoc(imageRef, decodeValue(b.image) as Data);
    }
    result.pins += await createMissing(`petaBlok/${b.id}/pins`, b.pins);
    const pinCount = (await getDocs(collection(db, 'petaBlok', b.id, 'pins'))).size;
    await updateDoc(ref, { pinCount, ...(!current.exists() && blok.isLocked ? { isLocked: true } : {}) });
  }

  const batch = writeBatch(db);
  addLog(batch, {
    recordId: 'pulihkan', tahun: new Date().getFullYear(), namaWajibPajak: 'Cadangan',
    field: 'Pulihkan Cadangan', nilaiLama: backup.exportedAt,
    nilaiBaru: `${result.records} data, ${result.histori} histori, ${result.blok} blok`,
  });
  await commit(batch);
  return result;
}
