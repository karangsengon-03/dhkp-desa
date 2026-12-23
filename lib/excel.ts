/**
 * lib/excel.ts
 * Susunan kolom Excel DHKP — dipakai ekspor dan cadangan, dan dikenali kembali
 * oleh impor (lib/importData.ts). Tanggal ditulis YYYY-MM-DD agar tidak berubah
 * saat diimpor lagi.
 */

import * as XLSX from 'xlsx';
import type { DHKPRecord } from '@/types';
import { FIELD_LABELS, RECORD_FIELDS, RecordField } from './record';

const HEADERS: Record<RecordField, string> = {
  ...FIELD_LABELS,
  nomor: 'No',
  namaWajibPajak: 'Nama WP',
};

const WIDTHS: Record<RecordField, number> = {
  nomor: 5, nop: 22, nomorInduk: 15, namaWajibPajak: 30, alamatObjekPajak: 35,
  pajakTerhutang: 18, perubahanPajak: 18, statusLunas: 12, tanggalBayar: 14,
  luasTanah: 12, luasBangunan: 14, dikelolaOleh: 20,
};

export function recordsToRows(records: DHKPRecord[]): (string | number)[][] {
  return [
    RECORD_FIELDS.map((f) => HEADERS[f]),
    ...records.map((r) =>
      RECORD_FIELDS.map((f) => (f === 'statusLunas' ? (r[f] ? 'Lunas' : 'Belum') : r[f] ?? '')),
    ),
  ];
}

export function appendRecordsSheet(wb: XLSX.WorkBook, tahun: number, records: DHKPRecord[]) {
  const ws = XLSX.utils.aoa_to_sheet(recordsToRows(records));
  ws['!cols'] = RECORD_FIELDS.map((f) => ({ wch: WIDTHS[f] }));
  XLSX.utils.book_append_sheet(wb, ws, `DHKP ${tahun}`);
}
