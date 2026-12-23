import { describe, expect, it } from 'vitest';
import { parseSheets, planImport } from '@/lib/importData';
import { recordsToRows } from '@/lib/excel';
import { normalizeRecord } from '@/lib/record';
import { record } from './fixtures';

const existing = [record(1), record(2, { statusLunas: true, tanggalBayar: '2026-03-15', perubahanPajak: -5000 })];
const plan = (rows: unknown[][], data = existing) =>
  planImport(parseSheets([{ name: 'DHKP 2026', rows }])[0].rows, data, 2026);

describe('impor', () => {
  it('ekspor lalu impor tidak mengubah apa pun', () => {
    const result = plan(recordsToRows(existing));
    expect(result.map((r) => [r.action, r.changes])).toEqual([['sama', []], ['sama', []]]);
  });

  it('kolom yang tidak ada tidak ditimpa', () => {
    const [row] = plan([['NOP', 'Pajak Terhutang'], [existing[1].nop, '30.000']]);
    expect(row.action).toBe('ubah');
    expect(row.data).toEqual({ pajakTerhutang: 30000 });
  });

  it('sel kosong tidak menghapus isi', () => {
    const [row] = plan([['NOP', 'Nama WP', 'Luas Tanah'], [existing[0].nop, '', '']]);
    expect(row.action).toBe('sama');
  });

  it('nilai tidak terbaca menolak baris, tidak menjadi 0', () => {
    const [row] = plan([['NOP', 'Pajak'], [existing[0].nop, 'dua puluh ribu']]);
    expect(row.action).toBe('error');
  });

  it('judul "No" dan "Nama Wajib Pajak" dikenali; nomor baru diisi otomatis', () => {
    const rows = plan([['No', 'NOP', 'Nama Wajib Pajak'], [7, 'A-1', 'Baru'], ['', 'A-2', 'Baru juga']]);
    expect(rows.map((r) => r.data.nomor)).toEqual([7, 8]);
  });

  it('menolak NOP ganda di berkas dan NOP angka yang kehilangan digit', () => {
    const dup = plan([['NOP', 'Nama'], ['X', 'a'], ['X', 'b']]);
    expect(dup[1].action).toBe('error');
    const big = plan([['NOP', 'Nama'], [351115000600200150, 'a']]);
    expect(big[0].action).toBe('error');
  });

  it('data lama berupa teks dirapikan saat dibaca', () => {
    const r = normalizeRecord('x', { nomor: '3', pajakTerhutang: '25.000', tanggalBayar: '15 Maret 2026', statusLunas: 'Lunas' });
    expect(r).toMatchObject({ nomor: 3, pajakTerhutang: 25000, tanggalBayar: '2026-03-15', statusLunas: true });
  });
});
