/**
 * tokens/colors.ts
 * Palet warna DHKP Desa Karang Sengon — Navy + Gold.
 * Nilai-nilai ini HARUS sinkron dengan CSS variables di globals.css.
 *
 * Penggunaan:
 *   - CSS variables di globals.css untuk komponen (var(--c-navy))
 *   - File ini sebagai referensi dan untuk generate CSS variables jika diperlukan
 */
export const colors = {
  navy: {
    DEFAULT: '#1E3A5F',
    dark:    '#152A45',
    mid:     '#2D5080',
    soft:    '#EBF1F8',  // light mode — bg ringan untuk icon, hover
  },
  gold: {
    DEFAULT: '#C9A227',
    dark:    '#A68420',
    soft:    '#FBF4E0',  // light mode
    text:    '#1A1000',  // teks kontras tinggi di atas bg gold
  },
  semantic: {
    ok:       '#1B6B2F',
    okSoft:   '#E6F4EA',
    err:      '#B71C1C',
    errSoft:  '#FDECEA',
    warn:     '#7A4000',
    warnSoft: '#FFF3E0',
  },
  surface: {
    bg:      '#F3F4F6',
    base:    '#FFFFFF',
    subtle:  '#F9FAFB',
    border:  '#E5E7EB',
    borderMd:'#D1D5DB',
  },
  text: {
    t1: '#111827',  // heading
    t2: '#374151',  // body
    t3: '#6B7280',  // label
    t4: '#9CA3AF',  // placeholder
    inv:'#FFFFFF',  // teks di atas bg gelap
  },
  // Dark mode overrides — referensi saja, aktif via [data-theme="dark"] di globals.css
  dark: {
    navySoft: '#243B55',
    navyMid:  '#5B8FD4',
    ok:       '#4ADE80',
    err:      '#F87171',
    bg:       '#0F1117',
    surface:  '#1A1F2E',
    surface2: '#212840',
    t1:       '#F0F4FF',
    t2:       '#D0D8F0',
    t3:       '#9AA5C4',
    t4:       '#5A6480',
  },
} as const;
