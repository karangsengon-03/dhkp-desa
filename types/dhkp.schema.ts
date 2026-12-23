import { z } from 'zod';
import { parseAngka } from '@/lib/parse';

/** Isian angka berformat Indonesia ("25.000" = dua puluh lima ribu). */
function angka(pesan: string, { wajib = false, bolehNegatif = false, bulat = false } = {}) {
  return z.string().trim().refine((v) => {
    const p = parseAngka(v);
    if (p.kind === 'empty') return !wajib;
    if (p.kind === 'invalid') return false;
    if (bulat && !Number.isInteger(p.value)) return false;
    return bolehNegatif || p.value >= 0;
  }, pesan);
}

const teks = z.string().trim().default('');

export const recordFormSchema = z.object({
  nomor: angka('Nomor urut harus berupa angka bulat', { bulat: true }),
  nop: z.string().trim().min(1, 'NOP wajib diisi'),
  nomorInduk: teks,
  namaWajibPajak: z.string().trim().min(1, 'Nama wajib pajak wajib diisi'),
  alamatObjekPajak: teks,
  pajakTerhutang: angka('Isi angka, contoh: 25.000', { wajib: true }),
  perubahanPajak: angka('Isi angka, contoh: 25.000 atau -5.000', { bolehNegatif: true }),
  statusLunas: z.boolean().default(false),
  tanggalBayar: z.string().default(''),
  luasTanah: angka('Isi angka, contoh: 1.250'),
  luasBangunan: angka('Isi angka, contoh: 45'),
  dikelolaOleh: teks,
});

export type RecordFormData = z.infer<typeof recordFormSchema>;
