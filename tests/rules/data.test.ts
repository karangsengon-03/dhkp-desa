/**
 * Fungsi lib/firestore.ts dijalankan terhadap firestore.rules di emulator.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, setLogLevel, updateDoc, Firestore,
} from 'firebase/firestore';
import * as api from '@/lib/firestore';
import { createBackup, parseBackup, restoreBackup } from '@/lib/backup';
import { planImport } from '@/lib/importData';
import { pickRecordData } from '@/lib/record';
import { record } from '../fixtures';

const session = vi.hoisted(() => ({ db: null as unknown, auth: { currentUser: null as null | { email: string } } }));
vi.mock('@/lib/firebase', () => ({
  get db() { return session.db; },
  auth: session.auth,
}));

const ADMIN = 'g0jeEqEX6aQpHJl1eSwUzjIVDUO2';
const EMAIL = 'admin@desa.test';
const Y = 2026;

let env: RulesTestEnvironment;
let db: Firestore;

async function raw<T>(fn: (db: Firestore) => Promise<T>): Promise<T> {
  let out!: T;
  await env.withSecurityRulesDisabled(async (c) => { out = await fn(c.firestore() as unknown as Firestore); });
  return out;
}
const count = (path: string) => raw(async (d) => (await getDocs(collection(d, path))).size);
const read = (path: string) => raw(async (d) => (await getDoc(doc(d, path))).data());
const seed = (n: number, year = Y) => raw(async (d) => {
  for (let i = 1; i <= n; i++) {
    const { id, ...data } = record(i, { tahun: year });
    await setDoc(doc(d, `dhkp/${year}/records/${id}`), data);
  }
});
const lockAll = () => raw((d) => setDoc(doc(d, 'settings/globalLock'), { isLocked: true, lockedBy: 'x' }));

beforeAll(async () => {
  setLogLevel('silent');
  env = await initializeTestEnvironment({
    projectId: 'demo-dhkp',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(() => env.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  db = env.authenticatedContext(ADMIN, { email: EMAIL }).firestore() as unknown as Firestore;
  session.db = db;
  session.auth.currentUser = { email: EMAIL };
});

describe('akses', () => {
  it('akun di luar daftar dan pengunjung tanpa login ditolak', async () => {
    await seed(1);
    const lain = env.authenticatedContext('orang-lain').firestore() as unknown as Firestore;
    const anon = env.unauthenticatedContext().firestore() as unknown as Firestore;
    await assertFails(getDoc(doc(lain, `dhkp/${Y}/records/r1`)));
    await assertFails(getDoc(doc(anon, `dhkp/${Y}/records/r1`)));
  });

  it('riwayat tidak bisa dipalsukan, diubah, atau dihapus', async () => {
    const entry = {
      recordId: 'x', tahun: Y, namaWajibPajak: 'a', field: 'Tambah Data', nilaiLama: '', nilaiBaru: 'b',
      editedBy: EMAIL, editedAt: serverTimestamp(),
    };
    await assertFails(setDoc(doc(db, 'changelog/a'), { ...entry, editedBy: 'orang@lain.test' }));
    await assertFails(setDoc(doc(db, 'changelog/a'), { ...entry, editedAt: new Date(2020, 0, 1) }));
    await assertSucceeds(setDoc(doc(db, 'changelog/a'), entry));
    await assertFails(updateDoc(doc(db, 'changelog/a'), { field: 'lain' }));
    await assertFails(deleteDoc(doc(db, 'changelog/a')));
  });
});

describe('data DHKP', () => {
  it('tambah, ubah, hapus: data dan riwayat tersimpan bersama', async () => {
    await api.addRecord(Y, pickRecordData(record(1)));
    const [first] = await api.getDHKP(Y);
    await api.updateRecord(Y, first, { pajakTerhutang: 30000, namaWajibPajak: first.namaWajibPajak });
    await api.deleteRecord(Y, first);
    expect(await count(`dhkp/${Y}/records`)).toBe(0);
    expect(await count('changelog')).toBe(3);
  });

  it('kunci global menolak semua perubahan, tanpa riwayat tersisa', async () => {
    await seed(1);
    await lockAll();
    const [r] = await api.getDHKP(Y);
    await assertFails(api.updateRecord(Y, r, { pajakTerhutang: 1 }));
    await assertFails(api.deleteRecord(Y, r));
    await assertFails(api.bulkMarkLunas(Y, [r]).catch((e) => { throw e.cause; }));
    expect(await count('changelog')).toBe(0);
  });

  it('tipe yang salah ditolak', async () => {
    await seed(1);
    await assertFails(updateDoc(doc(db, `dhkp/${Y}/records/r1`), { pajakTerhutang: '25.000' }));
    await assertFails(updateDoc(doc(db, `dhkp/${Y}/records/r1`), { statusLunas: 'ya' }));
  });

  it('kunci bisa dibuka lagi', async () => {
    await api.setGlobalLock(true);
    await api.setGlobalLock(false);
    expect(await read('settings/globalLock')).toMatchObject({ isLocked: false, lockedBy: EMAIL });
  });

  it('operasi besar lolos batas aturan: lunas massal, impor, salin tahun', async () => {
    await seed(450);
    const records = await api.getDHKP(Y);
    expect((await api.bulkMarkLunas(Y, records)).done).toBe(450);

    const rows = Array.from({ length: 300 }, (_, i) => ({
      line: i + 2, errors: [], values: { nop: `IMPOR-${i}`, namaWajibPajak: `Impor ${i}` },
    }));
    expect((await api.applyImport(Y, planImport(rows, records, Y))).done).toBe(300);

    expect((await api.copyYear(Y, Y + 1)).done).toBe(750);
    const next = await api.getDHKP(Y + 1);
    expect(next.every((r) => !r.statusLunas && r.tanggalBayar === '')).toBe(true);
    await expect(api.copyYear(Y, Y + 1)).rejects.toThrow('sudah berisi data');
  }, 120_000);
});

describe('peta blok dan histori', () => {
  it('blok terkunci: gambar, pin, nama, dan hapus ditolak', async () => {
    const { id } = await api.addPetaBlok('Blok I', 'admin');
    const blok = { ...(await read(`petaBlok/${id}`)), id } as Parameters<typeof api.renamePetaBlok>[0];
    const pin = { xPct: 1, yPct: 2, angkaPeta: 3, nops: ['A'], catatan: '', createdBy: 'admin' };
    await api.addPetaPin(blok, pin);
    await api.savePetaBlokImage(blok, 'data:image/jpeg;base64,AA', 1, 'a.jpg');
    await api.setPetaBlokLock(blok, true);
    await assertFails(api.addPetaPin(blok, pin));
    await assertFails(api.savePetaBlokImage(blok, 'x', 1, 'b.jpg'));
    await assertFails(api.renamePetaBlok(blok, 'Lain'));
    await assertFails(api.deletePetaBlok(blok));
    await api.setPetaBlokLock(blok, false);
    await api.deletePetaBlok(blok);
    expect(await count('petaBlok')).toBe(0);
    expect(await count(`petaBlok/${id}/pins`)).toBe(0);
  });

  const header = { nop: '35.11/1', nomorLetterC: 'C1', nomorPersil: '', kelasLahan: '', isLocked: false, createdBy: 'admin' };
  const entri = {
    urutan: 1, namaPemilik: 'A', namaWajibPajak: 'A', namaPengelola: 'A', statusPengelola: 'Pemilik' as const,
    tahunMulai: '2000', tahunBerakhir: '', luas: { nilai: 1, satuan: 'ha' as const },
    peralihan: { jenis: 'Waris' as const, dariNama: '', kepadaNama: '', catatan: '' }, editedBy: 'admin',
  };

  it('histori tidak pernah ditimpa; yang terkunci tidak bisa dihapus', async () => {
    await api.createHistoriTanah(header);
    await api.addHistoriEntri(header.nop, entri);
    await expect(api.createHistoriTanah({ ...header, nomorLetterC: '' })).rejects.toThrow('sudah ada');
    await api.setHistoriLock(header, true);
    await assertFails(api.addHistoriEntri(header.nop, entri));
    await assertFails(api.deleteHistoriTanah(header.nop));
    await api.setHistoriLock(header, false);
    await api.deleteHistoriTanah(header.nop);
    expect(await count('historiTanah')).toBe(0);
  });

  it('cadangan lengkap memulihkan yang hilang tanpa menimpa yang ada', async () => {
    await seed(3);
    const { id } = await api.addPetaBlok('Blok I', 'admin');
    const blok = { ...(await read(`petaBlok/${id}`)), id } as Parameters<typeof api.renamePetaBlok>[0];
    await api.addPetaPin(blok, { xPct: 1, yPct: 2, angkaPeta: 3, nops: [], catatan: '', createdBy: 'admin' });
    await api.setPetaBlokLock(blok, true);
    await api.createHistoriTanah(header);
    await api.addHistoriEntri(header.nop, entri);
    const backup = parseBackup(JSON.stringify(await createBackup()));

    await env.clearFirestore();
    await seed(1);
    await raw((d) => updateDoc(doc(d, `dhkp/${Y}/records/r1`), { namaWajibPajak: 'Sudah diubah' }));

    const result = await restoreBackup(backup);
    expect(result).toMatchObject({ records: 2, histori: 1, entri: 1, blok: 1, pins: 1, skippedLocked: [] });
    expect(await read(`dhkp/${Y}/records/r1`)).toMatchObject({ namaWajibPajak: 'Sudah diubah' });
    expect(await read(`petaBlok/${id}`)).toMatchObject({ isLocked: true, pinCount: 1 });
    expect(await read('historiTanah/35.11%2F1')).toMatchObject({ nomorLetterC: 'C1' });
  }, 60_000);
});
