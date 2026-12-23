/**
 * lib/printLayout.ts
 * Pembagian halaman cetak DHKP (A4 lanskap, Courier). Karena hurufnya
 * monospace dan lebar kolom tetap, jumlah baris teks tiap sel bisa dihitung,
 * sehingga halaman tidak meluap ketika nama atau alamat panjang.
 */

import type { DHKPRecord } from '@/types';

/** Lebar kolom dalam persen; totalnya 100 */
export const PRINT_COLUMNS = {
  no: 3.5, nop: 14, induk: 7, nama: 17, alamat: 19, pajak: 8,
  perubahan: 8, tanggal: 6, tanah: 5, bangunan: 5, dikelola: 7.5,
} as const;

/** Maksimal baris data per halaman, mengikuti format asli */
export const ROWS_PER_PAGE = 20;

/** Jumlah karakter yang muat dalam satu baris sel */
const CHARS = { nop: 26, induk: 12, nama: 30, alamat: 36, dikelola: 13 };

const ROW_MM = 4.4;
const EXTRA_LINE_MM = 3.35;
/** Tinggi tersedia untuk isi tabel, sudah menyisakan ruang tanda tangan */
const BODY_MM = 93;

export function countLines(text: string | undefined, width: number): number {
  const words = (text ?? '').trim().split(/\s+/).filter(Boolean);
  let lines = 1;
  let used = 0;
  for (const word of words) {
    const space = used > 0 ? 1 : 0;
    if (used + space + word.length <= width) {
      used += space + word.length;
      continue;
    }
    if (used > 0) lines++;
    // Kata yang lebih panjang dari satu baris dipotong
    lines += Math.ceil(word.length / width) - 1;
    used = word.length % width || width;
  }
  return lines;
}

export function rowHeight(r: DHKPRecord): number {
  const lines = Math.max(
    countLines(r.nop, CHARS.nop),
    countLines(r.nomorInduk, CHARS.induk),
    countLines(r.namaWajibPajak, CHARS.nama),
    countLines(r.alamatObjekPajak, CHARS.alamat),
    countLines(r.dikelolaOleh, CHARS.dikelola),
  );
  return ROW_MM + (lines - 1) * EXTRA_LINE_MM;
}

export interface PrintPage {
  records: DHKPRecord[];
  /** Jumlah baris kosong pengisi */
  emptyRows: number;
}

export function paginate(records: DHKPRecord[]): PrintPage[] {
  const pages: PrintPage[] = [];
  let current: DHKPRecord[] = [];
  let used = 0;

  const flush = () => {
    const room = Math.floor((BODY_MM - used) / ROW_MM);
    pages.push({ records: current, emptyRows: Math.max(0, Math.min(ROWS_PER_PAGE - current.length, room)) });
    current = [];
    used = 0;
  };

  for (const record of records) {
    const height = rowHeight(record);
    if (current.length > 0 && (current.length === ROWS_PER_PAGE || used + height > BODY_MM)) flush();
    current.push(record);
    used += height;
  }
  if (current.length > 0) flush();
  return pages;
}
