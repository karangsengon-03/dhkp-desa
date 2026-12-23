/**
 * lib/redact.ts
 * Hilangkan NOP dan parameter dari URL atau teks sebelum keluar dari perangkat.
 */

export function redactUrl(url: string): string {
  return url.replace(/[?#].*$/, '').replace(/\/histori\/[^/]+/, '/histori/[nop]');
}

/** Sembunyikan deretan angka panjang (NOP, NIK, telepon) dan alamat email. */
export function redactText(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
    .replace(/\d[\d.\-/%]{6,}\d/g, '[angka]')
    .slice(0, 300);
}
