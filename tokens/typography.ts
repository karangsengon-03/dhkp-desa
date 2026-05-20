/**
 * tokens/typography.ts
 *
 * PENTING: Pengguna desa banyak yang tidak familiar dengan font kecil.
 * Ukuran minimum body text: 16px — TIDAK PERNAH lebih kecil dari 14px di UI apapun.
 *
 * Nilai-nilai ini sinkron dengan --t-* tokens di globals.css.
 */
export const typography = {
  fontFamily: {
    sans: ['Plus Jakarta Sans', 'system-ui', '-apple-system', 'sans-serif'],
    mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace'],
  },
  fontSize: {
    '2xs': '12px',  // minimum — hanya badge/label kecil
    xs:    '13px',  // minimum praktis
    sm:    '15px',  // helper text, keterangan
    base:  '17px',  // body text — MINIMUM untuk konten utama
    lg:    '20px',
    xl:    '24px',
  },
  // Standar tipografi desa:
  // Heading halaman  : xl–2xl, bold
  // Body text        : base (17px), regular
  // Label form       : base (17px), medium — TIDAK PERNAH lebih kecil
  // Keterangan       : sm (15px) — hanya helper text
  // Badge            : xs (13px) — minimum untuk badge
} as const;
