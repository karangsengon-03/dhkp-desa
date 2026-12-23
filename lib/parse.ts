/**
 * lib/parse.ts
 * Pembacaan angka, tanggal, dan status dari ketikan pengguna atau berkas Excel.
 * Fungsi murni (tanpa Firebase) agar bisa dites.
 *
 * Aturan angka mengikuti kebiasaan Indonesia: titik = pemisah ribuan,
 * koma = desimal. Nilai yang tidak pasti DITOLAK, tidak pernah dijadikan 0.
 */

export type Parsed<T> =
  | { kind: 'empty' }
  | { kind: 'ok'; value: T }
  | { kind: 'invalid' };

const EMPTY = { kind: 'empty' } as const;
const INVALID = { kind: 'invalid' } as const;

function ok<T>(value: T): Parsed<T> {
  return { kind: 'ok', value };
}

function isBlank(value: unknown): boolean {
  return value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
}

export function parseAngka(value: unknown): Parsed<number> {
  if (isBlank(value)) return EMPTY;
  if (typeof value === 'number') return Number.isFinite(value) ? ok(value) : INVALID;
  if (typeof value !== 'string') return INVALID;

  let s = value.replace(/[\s\u00a0]/g, '');
  // Tanda strip = nol pada format akuntansi ("-", "Rp -")
  if (/^(rp\.?)?-$/i.test(s)) return ok(0);
  let negative = false;
  const paren = s.match(/^\((.+)\)$/);
  if (paren) { negative = true; s = paren[1]; }
  if (s.startsWith('-')) { negative = !negative; s = s.slice(1); }
  s = s.replace(/^rp\.?/i, '').replace(/,-$/, '');
  if (s.startsWith('-')) { negative = !negative; s = s.slice(1); }

  let normal: string | null = null;
  if (/^\d+$/.test(s)) normal = s;
  // 1.250.000 atau 1.250.000,50 (format Indonesia)
  else if (/^[1-9]\d{0,2}(\.\d{3})+(,\d{1,2})?$/.test(s)) normal = s.replace(/\./g, '').replace(',', '.');
  // 12,5 (desimal koma). Tiga angka setelah koma dianggap ambigu.
  else if (/^\d+,\d{1,2}$/.test(s)) normal = s.replace(',', '.');
  // 1,250,000 (format Inggris, minimal dua koma agar tidak ambigu)
  else if (/^[1-9]\d{0,2}(,\d{3}){2,}(\.\d{1,2})?$/.test(s)) normal = s.replace(/,/g, '');
  // 12.5 atau 0.25 (desimal titik)
  else if (/^\d+\.\d{1,2}$/.test(s) || /^0\.\d+$/.test(s)) normal = s;

  if (normal === null) return INVALID;
  const n = Number(normal);
  if (!Number.isFinite(n)) return INVALID;
  return ok(negative && n !== 0 ? -n : n);
}

/** Angka untuk satuan hektar: titik maupun koma selalu desimal ("0.250" = 0,25). */
export function parseDesimal(value: string): Parsed<number> {
  const s = value.trim().replace(',', '.');
  if (s === '') return EMPTY;
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(s)) return INVALID;
  return ok(Number(s));
}

/** Format angka untuk isian formulir — bisa dibaca kembali oleh parseAngka. */
export function formatAngka(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '';
  return n.toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

const BULAN: Record<string, number> = {
  januari: 1, jan: 1,
  februari: 2, pebruari: 2, feb: 2,
  maret: 3, mar: 3,
  april: 4, apr: 4,
  mei: 5, may: 5,
  juni: 6, jun: 6,
  juli: 7, jul: 7,
  agustus: 8, agu: 8, agt: 8, aug: 8,
  september: 9, sep: 9,
  oktober: 10, okt: 10, oct: 10,
  november: 11, nopember: 11, nov: 11,
  desember: 12, des: 12, dec: 12,
};

function toISO(y: number, m: number, d: number): Parsed<string> {
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1) return INVALID;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return INVALID;
  return ok(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
}

/**
 * Terima: 2026-03-15, 15/03/2026, 15-03-26, "15 Maret 2026",
 * nomor seri tanggal Excel, dan objek Date.
 */
export function parseTanggal(value: unknown): Parsed<string> {
  if (isBlank(value)) return EMPTY;
  if (value instanceof Date) {
    return toISO(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }
  if (typeof value === 'number') {
    // Nomor seri Excel: hari sejak 30-12-1899
    if (value < 1 || value > 100000) return INVALID;
    const date = new Date(Date.UTC(1899, 11, 30) + Math.floor(value) * 86_400_000);
    return toISO(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
  }
  if (typeof value !== 'string') return INVALID;
  const s = value.trim();
  if (s === '-') return EMPTY;

  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return toISO(Number(m[1]), Number(m[2]), Number(m[3]));

  m = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2}|\d{4})$/);
  if (m) {
    const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return toISO(year, Number(m[2]), Number(m[1]));
  }

  m = s.match(/^(\d{1,2})[\s-]+([A-Za-z]+)[\s-]+(\d{4})$/);
  if (m) {
    const month = BULAN[m[2].toLowerCase()];
    return month ? toISO(Number(m[3]), month, Number(m[1])) : INVALID;
  }
  return INVALID;
}

export function parseStatusLunas(value: unknown): Parsed<boolean> {
  if (isBlank(value)) return EMPTY;
  if (typeof value === 'boolean') return ok(value);
  const s = String(value).toLowerCase().trim();
  if (['lunas', 'sudah lunas', 'sudah', 'ya', 'true', '1'].includes(s)) return ok(true);
  if (['belum', 'belum lunas', 'tidak', 'false', '0'].includes(s)) return ok(false);
  return INVALID;
}
