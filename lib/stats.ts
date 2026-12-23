import { DHKPRecord } from '@/types';

export interface Capaian { nama: string; lunas: number; total: number }

/** Persen lunas. Tidak pernah 100 selama masih ada yang belum, tidak pernah 0 bila sudah ada yang lunas. */
export function persenLunas(lunas: number, total: number): number {
  if (total === 0 || lunas === 0) return 0;
  if (lunas === total) return 100;
  return Math.min(99, Math.max(1, Math.round((lunas / total) * 100)));
}

export function ringkasan(records: DHKPRecord[]) {
  const perPetugas = new Map<string, Capaian>();
  let lunas = 0, totalPajak = 0, dibayar = 0, luasTanah = 0, luasBangunan = 0;
  for (const r of records) {
    const pajak = r.pajakTerhutang || 0;
    totalPajak += pajak;
    luasTanah += r.luasTanah || 0;
    luasBangunan += r.luasBangunan || 0;
    const nama = (r.dikelolaOleh || '').trim() || 'Belum ditentukan';
    const p = perPetugas.get(nama) ?? { nama, lunas: 0, total: 0 };
    p.total++;
    if (r.statusLunas) { lunas++; dibayar += pajak; p.lunas++; }
    perPetugas.set(nama, p);
  }
  const total = records.length;
  return {
    total, lunas, belum: total - lunas, persen: persenLunas(lunas, total),
    totalPajak, dibayar, tunggakan: totalPajak - dibayar, luasTanah, luasBangunan,
    perPetugas: [...perPetugas.values()].sort((a, b) => b.total - a.total || a.nama.localeCompare(b.nama, 'id')),
  };
}

export type StatusPin = 'lunas' | 'belum' | 'kosong';

/** Status sebuah pin peta dari data DHKP yang terhubung: belum bila ada satu saja yang belum lunas */
export function statusPin(nops: string[], records: DHKPRecord[]): StatusPin {
  const terkait = records.filter(r => nops.includes(r.nop));
  if (terkait.length === 0) return 'kosong';
  return terkait.every(r => r.statusLunas) ? 'lunas' : 'belum';
}
