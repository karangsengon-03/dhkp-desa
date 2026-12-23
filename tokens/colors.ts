/**
 * tokens/colors.ts
 * Palet warna DHKP Desa Karang Sengon — hijau tua + emas padi ("Peta Bidang").
 * Referensi mode terang; sumber yang dipakai komponen adalah CSS variables di globals.css.
 */
export const colors = {
  brand: {
    DEFAULT: '#103A2E',
    dark:    '#0A2A21',
    mid:     '#1B7A48',
    soft:    '#E1F0E7',
  },
  accent: {
    DEFAULT: '#F2BE45',
    dark:    '#D9A52F',
    soft:    '#FDF3DA',
    text:    '#1A1000',  // teks di atas bg emas
  },
  semantic: {
    ok:       '#17693F',
    okSoft:   '#DDF1E4',
    err:      '#A23F1A',
    errSoft:  '#F8E6DE',
    warn:     '#7A4000',
    warnSoft: '#FFF3E0',
  },
  surface: {
    bg:       '#EEF2ED',
    base:     '#FFFFFF',
    subtle:   '#F6F8F5',
    border:   '#DFE6E1',
    borderMd: '#C7D2CB',
  },
  text: {
    t1: '#10231C',
    t2: '#2E4038',
    t3: '#47574F',
    t4: '#5B6B64',
    inv: '#FFFFFF',
  },
} as const;
