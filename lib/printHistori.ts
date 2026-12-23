/**
 * lib/printHistori.ts
 * Dokumen cetak riwayat kepemilikan tanah. Semua isian pengguna di-escape
 * sebelum masuk ke HTML.
 */

import type { HistoriEntri, HistoriTanah } from '@/types';

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function historiPrintHtml(h: HistoriTanah, entries: HistoriEntri[], now = new Date()): string {
  const e_ = escapeHtml;
  const rows = entries.map((e, i) => `
    <tr>
      <td>${i + 1}</td>
      <td>${e_(e.tahunMulai)}${e.tahunBerakhir ? ` – ${e_(e.tahunBerakhir)}` : ' – sekarang'}</td>
      <td>${e_(e.namaPemilik)}</td>
      <td>${e_(e.namaPengelola)}<br><small style="color:#444">${e_(e.statusPengelola)}</small></td>
      <td>${e_(e.luas?.nilai)} ${e.luas?.satuan === 'm2' ? 'm²' : e_(e.luas?.satuan)}</td>
      <td>
        <strong>${e_(e.peralihan?.jenis)}</strong>
        ${e.peralihan?.dariNama ? `<br>Dari: ${e_(e.peralihan.dariNama)}` : ''}
        ${e.peralihan?.kepadaNama ? `<br>Kepada: ${e_(e.peralihan.kepadaNama)}` : ''}
        ${e.peralihan?.catatan ? `<br><em style="color:#333;font-size:12px">${e_(e.peralihan.catatan)}</em>` : ''}
      </td>
    </tr>`).join('');

  return `<!DOCTYPE html>
<html lang="id"><head><meta charset="UTF-8">
<title>Histori Tanah — NOP ${e_(h.nop)}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Times New Roman', serif; font-size: 12pt; color: #000; background: #fff; padding: 20mm 20mm 20mm 25mm; }
  h1 { font-size: 16pt; text-align: center; margin-bottom: 4px; }
  h2 { font-size: 12pt; text-align: center; font-weight: normal; margin-bottom: 16px; }
  .meta { border: 1px solid #000; padding: 10px 14px; margin-bottom: 16px; display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .meta-item label { font-weight: bold; font-size: 10pt; }
  .meta-item span  { font-size: 10pt; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 10pt; }
  th, td { border: 1px solid #000; padding: 5px 8px; vertical-align: top; overflow-wrap: anywhere; }
  th { background: #e0e0e0; font-weight: bold; text-align: center; }
  tr { break-inside: avoid; }
  tr:nth-child(even) td { background: #f9f9f9; }
  .footer { margin-top: 20px; text-align: right; font-size: 10pt; }
  @media print { body { padding: 0; } @page { margin: 20mm 20mm 20mm 25mm; } }
</style></head><body>
  <h1>RIWAYAT KEPEMILIKAN TANAH</h1>
  <h2>Desa Karang Sengon — Kecamatan Klabang — Kabupaten Bondowoso</h2>
  <div class="meta">
    <div class="meta-item"><label>NOP / NOP SPPT</label><br><span>${e_(h.nop)}</span></div>
    <div class="meta-item"><label>Nomor Letter C</label><br><span>${e_(h.nomorLetterC || '-')}</span></div>
    <div class="meta-item"><label>Nomor Persil</label><br><span>${e_(h.nomorPersil || '-')}</span></div>
    <div class="meta-item"><label>Kelas Lahan</label><br><span>${e_(h.kelasLahan || '-')}</span></div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:30px">No.</th>
        <th style="width:90px">Periode</th>
        <th>Nama Pemilik</th>
        <th>Pengelola</th>
        <th style="width:80px">Luas</th>
        <th>Peralihan / Keterangan</th>
      </tr>
    </thead>
    <tbody>${rows || '<tr><td colspan="6" style="text-align:center">Belum ada entri.</td></tr>'}</tbody>
  </table>
  <div class="footer">
    Dicetak pada: ${now.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })}
  </div>
</body></html>`;
}
