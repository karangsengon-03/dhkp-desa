/**
 * Daftar tahun pajak. Mulai Desember, tahun berikutnya sudah bisa dipilih
 * agar datanya bisa disiapkan.
 */
export function tahunList(now = new Date(), back = 4): number[] {
  const current = now.getFullYear();
  const top = now.getMonth() === 11 ? current + 1 : current;
  return Array.from({ length: top - current + back + 1 }, (_, i) => top - i);
}

/** Rentang tahun untuk cadangan lengkap — semua tahun yang mungkin berisi data. */
export function semuaTahun(now = new Date()): number[] {
  const top = now.getFullYear() + 1;
  return Array.from({ length: top - 2015 + 1 }, (_, i) => top - i);
}
