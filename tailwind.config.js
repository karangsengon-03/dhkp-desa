/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],

  // darkMode via data-theme attribute — konsisten dengan globals.css
  darkMode: ['class', '[data-theme="dark"]'],

  theme: {
    extend: {
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace'],
      },

      // ── Colors — sinkron dengan CSS variables di globals.css ────────
      // Menggunakan var() agar respek terhadap dark mode via [data-theme="dark"]
      colors: {
        surface: {
          base:     'var(--c-surface)',
          subtle:   'var(--c-surface-2)',
          bg:       'var(--c-bg)',
        },
        text: {
          primary:   'var(--c-t1)',
          secondary: 'var(--c-t2)',
          tertiary:  'var(--c-t3)',
          disabled:  'var(--c-t4)',
          inverse:   'var(--c-inv)',
        },
        brand: {
          navy:      'var(--c-navy)',
          'navy-dark': 'var(--c-navy-dark)',
          'navy-mid':  'var(--c-navy-mid)',
          'navy-soft': 'var(--c-navy-soft)',
          gold:      'var(--c-gold)',
          'gold-dark': 'var(--c-gold-dark)',
          'gold-soft': 'var(--c-gold-soft)',
        },
        status: {
          ok:        'var(--c-ok)',
          'ok-soft': 'var(--c-ok-soft)',
          err:       'var(--c-err)',
          'err-soft':'var(--c-err-soft)',
          warn:      'var(--c-warn)',
          'warn-soft':'var(--c-warn-soft)',
        },
        border: {
          DEFAULT: 'var(--c-border)',
          md:      'var(--c-border-md)',
        },
      },

      // ── Border radius — sinkron dengan --r-* tokens ─────────────────
      borderRadius: {
        xs:   'var(--r-xs)',   // 4px
        sm:   'var(--r-sm)',   // 6px
        md:   'var(--r-md)',   // 8px
        lg:   'var(--r-lg)',   // 12px
        xl:   'var(--r-xl)',   // 16px
        full: 'var(--r-full)', // 9999px
      },

      // ── Box shadow — sinkron dengan --sh-* tokens ───────────────────
      boxShadow: {
        xs: 'var(--sh-xs)',
        sm: 'var(--sh-sm)',
        md: 'var(--sh-md)',
        lg: 'var(--sh-lg)',
      },

      // ── Z-index — sinkron dengan tokens/z-index.ts ──────────────────
      // CATATAN: File ini adalah format Tailwind v3. Karena project menggunakan
      // Tailwind v4 (@import "tailwindcss"), theme.extend di bawah TIDAK berpengaruh
      // sebagai utility class — konfigurasi v4 dilakukan via @theme {} di globals.css.
      // File ini dipertahankan hanya untuk referensi dan content scanning.
      // SATU-SATUNYA sumber z-index yang berlaku: tokens/z-index.ts
      zIndex: {
        base:     '0',
        raised:   '10',
        dropdown: '20',
        sticky:   '30',   // header fixed
        banner:   '35',   // offline/update banners
        overlay:  '40',
        modal:    '50',
        popover:  '60',
        toast:    '70',
        tooltip:  '80',
        maximum:  '90',
      },

      // ── Transition duration — animasi minimal untuk konteks desa ────
      transitionDuration: {
        instant: '50ms',
        fast:    '100ms',
        normal:  '150ms',
        slow:    '200ms',
        // Tidak ada animasi UI yang melebihi 200ms untuk desa
      },

      // ── Min height — touch target desa ──────────────────────────────
      minHeight: {
        touch: '48px',  // --touch token = 48px, minimum touch target
        '11':  '44px',  // alias untuk tombol kecil minimum 44px
      },

      // ── Keyframes untuk animasi minimal ─────────────────────────────
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to:   { opacity: '1' },
        },
        'slide-in-bottom': {
          from: { transform: 'translateY(100%)' },
          to:   { transform: 'translateY(0)' },
        },
        spin: {
          to: { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        'fade-in':         'fade-in 0.15s ease-out',
        'slide-in-bottom': 'slide-in-bottom 0.2s cubic-bezier(0, 0, 0.2, 1)',
        spin:              'spin 0.7s linear infinite',
      },
    },
  },

  plugins: [],
};
