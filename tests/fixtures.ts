import type { DHKPRecord } from '@/types';

export function record(n: number, over: Partial<DHKPRecord> = {}): DHKPRecord {
  return {
    id: `r${n}`, nomor: n, nop: `35.11.000.000.000-${String(n).padStart(4, '0')}.0`,
    nomorInduk: `3511${n}`, namaWajibPajak: `Warga ${n}`, alamatObjekPajak: 'Dusun Krajan RT 01 RW 02',
    pajakTerhutang: 25000, perubahanPajak: 0, statusLunas: false, tanggalBayar: '',
    luasTanah: 500, luasBangunan: 60, dikelolaOleh: 'Petugas A', tahun: 2026, ...over,
  };
}
