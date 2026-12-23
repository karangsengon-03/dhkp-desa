/**
 * lib/record.ts
 * Definisi field data DHKP: label, normalisasi, dan perbandingan. Fungsi murni.
 */

import type { DHKPRecord } from '@/types';
import { parseAngka, parseStatusLunas, parseTanggal } from './parse';

export const RECORD_FIELDS = [
  'nomor', 'nop', 'nomorInduk', 'namaWajibPajak', 'alamatObjekPajak',
  'pajakTerhutang', 'perubahanPajak', 'statusLunas', 'tanggalBayar',
  'luasTanah', 'luasBangunan', 'dikelolaOleh',
] as const;

export type RecordField = (typeof RECORD_FIELDS)[number];
export type RecordData = Pick<DHKPRecord, RecordField>;

export const FIELD_LABELS: Record<RecordField, string> = {
  nomor:            'Nomor Urut',
  nop:              'NOP',
  nomorInduk:       'Nomor Induk',
  namaWajibPajak:   'Nama Wajib Pajak',
  alamatObjekPajak: 'Alamat Objek Pajak',
  pajakTerhutang:   'Pajak Terhutang',
  perubahanPajak:   'Perubahan Pajak',
  statusLunas:      'Status Lunas',
  tanggalBayar:     'Tanggal Bayar',
  luasTanah:        'Luas Tanah',
  luasBangunan:     'Luas Bangunan',
  dikelolaOleh:     'Dikelola Oleh',
};

export const NUMBER_FIELDS = ['nomor', 'pajakTerhutang', 'perubahanPajak', 'luasTanah', 'luasBangunan'] as const;
export const TEXT_FIELDS = ['nop', 'nomorInduk', 'namaWajibPajak', 'alamatObjekPajak', 'dikelolaOleh'] as const;

function angka(value: unknown): number {
  const parsed = parseAngka(value);
  return parsed.kind === 'ok' ? parsed.value : 0;
}

/**
 * Samakan bentuk data dari Firestore. Data lama bisa berisi angka berupa teks
 * atau tanggal "15 Maret 2026" (hasil impor versi sebelumnya).
 */
export function normalizeRecord(id: string, raw: Record<string, unknown>): DHKPRecord {
  const tanggal = parseTanggal(raw.tanggalBayar);
  const status = parseStatusLunas(raw.statusLunas);
  const record: Record<string, unknown> = { ...raw, id };
  for (const f of NUMBER_FIELDS) record[f] = angka(raw[f]);
  for (const f of TEXT_FIELDS) record[f] = String(raw[f] ?? '');
  record.statusLunas = status.kind === 'ok' ? status.value : false;
  record.tanggalBayar =
    tanggal.kind === 'ok' ? tanggal.value : tanggal.kind === 'empty' ? '' : String(raw.tanggalBayar);
  return record as unknown as DHKPRecord;
}

export interface FieldChange {
  field: RecordField;
  from: string | number | boolean;
  to: string | number | boolean;
}

/** Perubahan yang akan terjadi bila `after` diterapkan ke `before`. Field yang tidak diisi diabaikan. */
export function diffRecord(before: Partial<RecordData>, after: Partial<RecordData>): FieldChange[] {
  const changes: FieldChange[] = [];
  for (const field of RECORD_FIELDS) {
    const to = after[field];
    if (to === undefined) continue;
    const from = before[field] ?? '';
    if (String(from).trim() !== String(to).trim()) changes.push({ field, from, to });
  }
  return changes;
}

/** Ambil hanya field data (tanpa id, timestamp) — dipakai saat menyalin atau membuat data. */
export function pickRecordData(record: Partial<DHKPRecord>): RecordData {
  return {
    nomor: record.nomor ?? 0,
    nop: record.nop ?? '',
    nomorInduk: record.nomorInduk ?? '',
    namaWajibPajak: record.namaWajibPajak ?? '',
    alamatObjekPajak: record.alamatObjekPajak ?? '',
    pajakTerhutang: record.pajakTerhutang ?? 0,
    perubahanPajak: record.perubahanPajak ?? 0,
    statusLunas: record.statusLunas ?? false,
    tanggalBayar: record.tanggalBayar ?? '',
    luasTanah: record.luasTanah ?? 0,
    luasBangunan: record.luasBangunan ?? 0,
    dikelolaOleh: record.dikelolaOleh ?? '',
  };
}
