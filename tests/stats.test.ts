import { describe, expect, it } from 'vitest';
import { persenLunas, ringkasan, statusPin } from '../lib/stats';
import { DHKPRecord } from '../types';

const data = (over: Partial<DHKPRecord>): DHKPRecord => ({
  id: 'r', nomor: 1, nop: 'n1', nomorInduk: '', namaWajibPajak: 'Warga', alamatObjekPajak: '',
  pajakTerhutang: 25000, perubahanPajak: 0, statusLunas: false, tanggalBayar: '',
  luasTanah: 100, luasBangunan: 40, dikelolaOleh: '', tahun: 2026, ...over,
});

describe('persenLunas', () => {
  it('tidak membulatkan menjadi 100% atau 0% secara menyesatkan', () => {
    expect(persenLunas(0, 0)).toBe(0);
    expect(persenLunas(999, 1000)).toBe(99);
    expect(persenLunas(1, 1000)).toBe(1);
    expect(persenLunas(1000, 1000)).toBe(100);
    expect(persenLunas(812, 1248)).toBe(65);
  });
});

describe('ringkasan', () => {
  it('menjumlah uang dan mengelompokkan per petugas', () => {
    const r = ringkasan([
      data({ dikelolaOleh: 'B ', statusLunas: true }),
      data({ dikelolaOleh: 'B', pajakTerhutang: 10000 }),
      data({ dikelolaOleh: '' }),
    ]);
    expect(r).toMatchObject({ total: 3, lunas: 1, belum: 2, totalPajak: 60000, dibayar: 25000, tunggakan: 35000, luasTanah: 300 });
    expect(r.perPetugas).toEqual([
      { nama: 'B', lunas: 1, total: 2 },
      { nama: 'Belum ditentukan', lunas: 0, total: 1 },
    ]);
  });
});

describe('statusPin', () => {
  const records = [data({ nop: 'a', statusLunas: true }), data({ nop: 'b' })];
  it('belum bila satu saja belum lunas, kosong bila tidak terhubung', () => {
    expect(statusPin(['a'], records)).toBe('lunas');
    expect(statusPin(['a', 'b'], records)).toBe('belum');
    expect(statusPin([], records)).toBe('kosong');
    expect(statusPin(['tidak-ada'], records)).toBe('kosong');
  });
});
