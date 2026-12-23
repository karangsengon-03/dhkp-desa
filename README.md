# DHKP Desa Karang Sengon

Aplikasi web pengelolaan **Daftar Himpunan Ketetapan Pajak (DHKP)** untuk Desa Karang Sengon, Kecamatan Klabang, Kabupaten Bondowoso, Jawa Timur.

Dibangun sebagai Progressive Web App (PWA) berbasis Next.js + Firebase, dirancang untuk perangkat desa termasuk pengguna lanjut usia — aksesibilitas dan kemudahan penggunaan adalah prioritas utama.

**Versi saat ini:** `1.3.0` — lihat [Riwayat Perubahan](#riwayat-perubahan) untuk detail lengkap setiap rilis.

> Dokumen ini adalah **satu-satunya sumber kebenaran** untuk proyek ini — mencakup panduan penggunaan, setup, struktur kode, dan riwayat perubahan lengkap sejak awal proyek. Tidak ada file `.md` lain di repository ini.

---

## Daftar Isi

- [Fitur Utama](#fitur-utama)
- [Tech Stack](#tech-stack)
- [Setup Lokal](#setup-lokal)
- [Struktur Folder](#struktur-folder)
- [Scripts](#scripts)
- [Deploy](#deploy)
- [Catatan Keamanan](#catatan-keamanan)
- [Standar Kode & Design System](#standar-kode--design-system)
- [Kontributor](#kontributor)
- [Riwayat Perubahan](#riwayat-perubahan)

---

## Fitur Utama

- **Data DHKP** — Kelola data wajib pajak bumi dan bangunan (PBB-P2) per tahun, lengkap dengan status lunas/belum, pencarian, filter, dan toggle kolom.
- **Tandai Lunas Massal** — Tandai banyak data lunas sekaligus tanpa klik satu-satu: pilih manual lewat checkbox, atau otomatis berdasarkan rentang nomor urut, nama wajib pajak, alamat objek, atau siapa yang mengelola (berguna saat satu petugas menagih ke banyak lokasi/wajib pajak dalam satu hari). Selalu ada preview sebelum eksekusi, dan setiap data yang diubah tetap tercatat di Riwayat Perubahan.
- **Rekap** — Ringkasan statistik pembayaran: jumlah lunas, belum lunas, total pajak terhutang, dengan mode cetak.
- **Ekspor/Impor Excel** — Ekspor data ke XLSX; impor berdasarkan NOP dengan pratinjau perubahan per kolom. Hanya kolom yang ada dan terisi yang diubah.
- **Cadangan Lengkap** — Unduh seluruh isi basis data (JSON) dan pulihkan bagian yang hilang.
- **Tahun Baru** — Salin daftar wajib pajak tahun lalu ke tahun kosong (status lunas direset).
- **Riwayat Perubahan** — Log audit setiap perubahan data dengan nama petugas dan waktu (immutable — tidak bisa diedit/dihapus).
- **Peta Blok** — Peta interaktif per blok wilayah dengan gambar latar (di-upload & dikompresi otomatis) dan pin lokasi objek pajak yang bisa diklik untuk lihat/edit detail.
- **Histori Tanah** — Riwayat kepemilikan/peralihan tanah per NOP: jenis transfer, luas, pemilik sebelum/sesudah, dengan cetak PDF.
- **Pengaturan** — Informasi desa (nama, kecamatan, logo kiri/kanan), kunci data global, manajemen akun.
- **Global Lock** — Admin dapat mengunci data; kunci ditegakkan oleh aturan Firestore, bukan hanya tampilan.
- **Offline** — Perubahan disimpan di perangkat dan dikirim saat koneksi pulih (impor, salin tahun, hapus blok/histori, dan cadangan butuh koneksi).
- **PWA** — Dapat diinstal di perangkat mobile, service worker network-first dengan auto-update, offline persistence via IndexedDB.
- **Dark Mode** — Dukungan tema gelap/terang, tersimpan per perangkat.
- **Data Masking** — NOP dan Nomor Induk ditampilkan sebagian (masked) di tabel, dengan toggle mata untuk melihat penuh.

---

## Tech Stack

| Teknologi | Versi | Keterangan |
|---|---|---|
| Next.js | 16.5 | App Router + Turbopack |
| React | 19.3 | |
| TypeScript | 5.9 | `strict: true` |
| Tailwind CSS | 4 | Design tokens di `tokens/` + `globals.css` |
| Firebase | 13 | Firestore (data, realtime) + Auth (login) |
| Lucide React | 1.x | Ikon (satu-satunya sumber ikon — tidak ada emoji di UI) |
| XLSX (SheetJS) | 0.20.3 | Ekspor/impor Excel — dipasang dari cdn.sheetjs.com (versi npm berhenti di 0.18.5) |
| Zod | 4 | Validasi form & environment variables |
| Vitest | 5 | Tes unit dan tes aturan Firestore |
| Vercel Analytics + Speed Insights | 2.x | NOP disamarkan dari URL sebelum dikirim |

---

## Setup Lokal

### Prasyarat

- Node.js 22.12+ (aplikasi berjalan di 20.9+, tetapi alat tes butuh 22.12+)
- npm 9+
- Java 21+ (hanya untuk `npm run test:rules`)
- Akun Firebase dengan project aktif

### Langkah

1. **Clone repository**
   ```bash
   git clone https://github.com/karangsengon-03/dhkp-desa.git
   cd dhkp-desa
   ```

2. **Install dependencies**
   ```bash
   npm ci
   ```

3. **Buat file `.env.local`** di root proyek dengan enam variabel pada [Konfigurasi Firebase](#konfigurasi-firebase).

4. **Jalankan development server**
   ```bash
   npm run dev
   ```
   Buka [http://localhost:3000](http://localhost:3000).

### Konfigurasi Firebase

Buka [Firebase Console](https://console.firebase.google.com) → Project Settings → Web App → Firebase SDK snippet, lalu isi ke `.env.local`:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

Semua 6 variabel wajib diisi — divalidasi ketat via Zod di `lib/env.ts` saat build/SSR (build akan gagal dengan pesan jelas jika ada yang kosong).

Aktifkan di Firebase Console:
- **Authentication** → Sign-in method → Email/Password
- **Firestore Database** → Buat database (mode production)
- Ganti daftar UID di `firestore.rules` dengan UID akun petugas, lalu pasang aturannya: `firebase deploy --only firestore:rules --project ID_PROYEK`, atau tempel manual di Console → Firestore → Rules

### Monitoring Error

Galat di peramban dikirim ke `/api/log` (angka panjang dan email disamarkan) dan terbaca di dashboard Vercel → project → Logs, dengan awalan `[DHKP:client]`.

---

## Struktur Folder

```
app/                          # Next.js App Router — setiap folder = 1 route
├── api/
│   ├── auth/session/         # Set/hapus cookie penanda sesi
│   └── log/                  # Penerima laporan galat dari peramban
├── dashboard/                # Beranda & statistik ringkasan
├── data/                     # Tabel data DHKP + CRUD
├── export-import/            # Ekspor/impor Excel
├── histori/                  # Daftar histori tanah + [nop]/ detail per NOP
├── login/                    # Halaman login
├── offline/                  # Halaman fallback saat offline (PWA)
├── pengaturan/                # Pengaturan desa & akun
├── peta-blok/                # Daftar blok + [blokId]/ peta interaktif per blok
├── rekap/                    # Rekap lunas/belum + mode cetak
├── riwayat/                  # Riwayat perubahan (changelog viewer)
├── error.tsx                 # Error boundary global
├── not-found.tsx             # Halaman 404
├── layout.tsx                # Root layout (font, service worker register, theme)
└── globals.css               # Seluruh CSS global, dikonsumsi lewat design tokens

components/
├── dhkp/                     # Modal, tabel, form khusus data DHKP
├── export-import/             # Seksi ekspor & impor (SeksiExport, SeksiImport)
├── histori/                  # Form entri histori tanah
├── layout/                   # AppShell, Header, Sidebar
├── pengaturan/                # Seksi halaman pengaturan (Akun, InfoDesa, Cadangan)
├── peta-blok/                 # Form & popup pin peta blok
├── print/                    # Template cetak DHKP & rekap
├── shared/                   # OfflineIndicator, Telemetry
└── ui/                        # Komponen UI generik (Button, Modal, Toast, Input, dll.)

hooks/
├── useAuth.ts                # State autentikasi Firebase
├── useDHKP.ts                # Subscribe realtime data DHKP per tahun
├── useGlobalLock.ts          # Subscribe status kunci data global
├── useHistori.ts             # useHistoriList + useHistoriEntri (histori tanah)
├── useIsOnline.ts            # Status koneksi browser (useSyncExternalStore)
├── useNetworkStatus.ts       # Status jaringan untuk keperluan lain di UI
├── usePetaBlok.ts            # usePetaBlokList + usePetaPin (peta blok)
├── useTheme.ts                # Dark/light mode (useSyncExternalStore)
├── useToggleLock.ts          # Toggle kunci data (dengan konfirmasi)
├── useDialog.ts              # Fokus, Escape, dan gulir untuk dialog
└── useSubscription.ts        # Pola loading/galat/coba-lagi untuk data realtime

lib/
├── auth.ts                   # Login/logout, kredensial tersimpan di perangkat
├── backup.ts                 # Cadangan lengkap dan pemulihan
├── changelog.ts              # Membaca riwayat perubahan (bertahap)
├── env.ts                    # Validasi environment variables (Zod)
├── excel.ts                  # Susunan kolom Excel
├── firebase.ts               # Inisialisasi Firebase + offline persistence
├── firestore.ts              # Semua CRUD & subscribe Firestore
├── format.ts                 # Format angka dan tanggal Indonesia
├── ids.ts                    # ID dokumen dari NOP
├── imageCompress.ts          # Kompresi gambar peta dan logo
├── importData.ts             # Membaca Excel dan menyusun rencana impor
├── logger.ts                 # Log dan pelaporan galat
├── masking.ts                # maskNOP() dan maskNomorInduk()
├── parse.ts                  # Membaca angka, tanggal, status
├── printHistori.ts           # Dokumen cetak histori (dengan escape HTML)
├── printLayout.ts            # Pembagian halaman cetak DHKP
├── record.ts                 # Field data DHKP: label, normalisasi, perbandingan
├── redact.ts                 # Penyamaran NOP/email sebelum keluar perangkat
├── routes.ts                 # Daftar path aplikasi
├── write.ts                  # Batch data + riwayat, mode offline
└── years.ts                  # Daftar tahun pajak

tests/                         # Tes unit; tests/rules/ butuh emulator

types/
├── index.ts                  # Semua TypeScript interfaces & types domain
└── dhkp.schema.ts             # Zod schema recordFormSchema + type RecordFormData

tokens/                        # Design tokens — satu sumber kebenaran visual
├── colors.ts
├── spacing.ts
├── typography.ts
├── z-index.ts
├── meta.ts
└── index.ts

public/
├── icons/                    # 8 ukuran ikon PWA (72–512px)
├── manifest.json               # PWA manifest
├── sw.template.js              # Template service worker — YANG di-commit ke git
├── sw.js                       # Hasil generate saat build (BUKAN di-commit — lihat .gitignore)
└── [favicon & file lainnya]

scripts/
└── inject-sw-hash.mjs         # Prebuild script: generate sw.js dari sw.template.js dengan hash unik

Root:
├── proxy.ts                   # Next.js Middleware — proteksi route via cookie sesi (nama file wajib "proxy.ts" per Next.js 16)
├── firestore.rules            # Firestore Security Rules — WAJIB di-deploy ke Firebase Console
├── firestore.indexes.json     # Index Firestore untuk query kompleks
├── next.config.ts             # Config Next.js + security headers lengkap
├── tailwind.config.js          # Config Tailwind, extend dari tokens/
├── tsconfig.json               # strict: true
├── vercel.json                  # Config build Vercel
├── firebase.json               # Lokasi aturan dan emulator
└── .github/workflows/ci.yml    # Lint, tipe, tes, build
```

---

## Scripts

```bash
npm run dev         # Development server (Turbopack)
npm run build       # Build production (menjalankan prebuild otomatis)
npm run start       # Jalankan production build lokal
npm run lint        # ESLint
npm run typecheck   # tsc --noEmit
npm test            # Tes unit
npm run test:rules  # Tes aturan Firestore di emulator (butuh Java 21)
```

---

## Deploy

### Via Vercel (Auto-deploy)

Repository terhubung ke Vercel dengan auto-deploy dari branch `main`:

1. Push ke `main` → Vercel otomatis build & deploy
2. Pastikan **Environment Variables** sudah diisi di Vercel Dashboard (Project → Settings → Environment Variables) — 6 variabel Firebase yang sama seperti `.env.local`
3. URL production: `https://dhkp-desa.vercel.app` *(sesuaikan dengan domain project Vercel Anda yang sebenarnya)*

### Manual

Tidak ada script deploy otomatis (`deploy.bat` sengaja dihapus dari proyek — lihat changelog `v0.4.0`, alasan: workflow Git manual lebih transparan untuk tim kecil). Alur manual:

```bash
git add .
git commit -m "pesan commit"
git push
```

Push ke `main` akan otomatis memicu build & deploy di Vercel.

---

## Catatan Keamanan

- **Jangan commit `.env.local`** — sudah dikecualikan via `.gitignore`
- **Keamanan data ada di `firestore.rules`** (daftar UID, kunci global/blok/histori, riwayat hanya bisa ditambah). Aturan wajib dipasang ke proyek Firebase; pasang **setelah** versi aplikasi yang sesuai ter-deploy
- Aplikasi **tidak menyimpan kata sandi**. Sesi Firebase tetap aktif di perangkat (tombol "Lanjutkan sebagai"), dan setelah "Keluar" kata sandi diisi oleh pengelola sandi peramban. Perangkat tetap harus dikunci layar
- Cookie `dhkp_session` hanya pengalih tampilan dan tidak diverifikasi; bukan pengaman
- CSP produksi masih mengizinkan `unsafe-inline` (skrip inline Next.js)
- NOP dan Nomor Induk di-mask di tabel, dan NOP disamarkan dari URL analitik
- Batasi API key Firebase ke domain aplikasi dan aktifkan App Check

---

## Standar Kode & Design System

Panduan ini berlaku untuk semua kontribusi kode di proyek ini, agar konsisten dari sesi ke sesi maupun antar developer.

- **Semua nilai visual (warna, spacing, tipografi, z-index) HARUS berasal dari `tokens/` / CSS custom properties** (`var(--c-*)`, `var(--sp-*)`, `var(--text-*)`, dll). Tidak boleh ada nilai hardcode baru. Pengecualian yang sudah disahkan: warna cetak di `PrintDHKP.tsx` (konteks print butuh kontrol presisi, dijustifikasi di kode).
- **Tidak ada emoji di UI** — semua ikon lewat Lucide React.
- **Istilah UI berbahasa Indonesia non-teknikal**: "Beranda" (bukan "Dashboard"), "Unggah" (bukan "Upload"), "cadangan" (bukan "backup"), "Unduh" (bukan "Download"), "data" (bukan "record").
- **Format tanggal Indonesia**: gunakan fungsi dari `lib/format.ts` (`formatTanggal`, `formatTimestamp`, dll.) — jangan format tanggal secara manual/inline di komponen.
- **TypeScript strict mode aktif** — semua PR harus lolos `tsc --noEmit` tanpa error.
- **Touch target minimum 48×48px** untuk semua elemen interaktif (standar aksesibilitas untuk pengguna lanjut usia).
- **Versioning: SemVer murni (`MAJOR.MINOR.PATCH`)**:
  - **PATCH** — bug fix, upgrade dependency non-breaking, perbaikan dokumentasi, tanpa perubahan perilaku yang disengaja bagi pengguna
  - **MINOR** — fitur baru yang backward-compatible
  - **MAJOR** — breaking change (perubahan skema data, penghapusan fitur, perubahan alur kerja pengguna)

---

## Kontributor

- **Angga** — Developer utama
- **Riski** — Sekretaris Desa, pengujian & masukan

---

## Lisensi

Proprietary — Pemerintah Desa Karang Sengon, Kecamatan Klabang, Kabupaten Bondowoso.

---

## Riwayat Perubahan

Format mengikuti [Semantic Versioning](https://semver.org/lang/id/): `MAJOR.MINOR.PATCH`.

### v1.3.0 — 2026-12-23

Desain ulang "Peta Bidang".

- **Tampilan:** palet hijau tua dan emas padi, header terang, navigasi bawah di ponsel, logo dan ikon aplikasi "Petak Lunas".
- **Beranda:** 100 petak (1% per petak), jumlah dibayar dan tunggakan, capaian per petugas.
- **Data:** di ponsel tampil sebagai kartu; tabel tetap dipakai di layar lebar.
- **Peta blok:** pin berwarna menurut status lunas; data terhubung bisa ditandai lunas dari peta.

### v1.2.0 — 2026-12-23

Perbaikan hasil audit menyeluruh.

- **Data:** impor tidak lagi menimpa kolom yang tidak ada atau menjadikan angka tak terbaca sebagai 0; tanggal tetap utuh setelah ekspor–impor; setiap perubahan dan riwayatnya ditulis dalam satu batch; histori tanah tidak bisa tertimpa; kunci ditegakkan di aturan Firestore.
- **Fitur:** cadangan lengkap dan pemulihan, salin data ke tahun baru, mode offline yang tidak menggantung, tombol "Lanjutkan" di halaman masuk.
- **Tampilan:** cetak DHKP tidak meluap, utility Tailwind berfungsi kembali, kontras dan area sentuh diperbesar, dialog bisa dipakai dengan papan ketik, tema mengikuti sistem.
- **Keamanan:** kata sandi tidak lagi disimpan aplikasi (diserahkan ke pengelola sandi peramban); HTML cetak di-escape, `unsafe-eval` dihapus di produksi, NOP disamarkan dari analitik.
- **Proyek:** Next.js 16.5, React 19.3, Firebase 13, Zod 4; tes, CI, dan `package-lock.json`.

### v1.1.0 — 2026-08-13
**Scope: Fitur baru Tandai Lunas Massal, perbaikan sumber kebenaran versi aplikasi**

#### 🟢 Fitur baru: Tandai Lunas Massal
- `components/dhkp/BulkMarkLunasModal.tsx` (BARU): modal dua mode untuk menandai banyak data DHKP lunas sekaligus dalam satu aksi
  - **Mode Manual** — centang baris lewat checkbox di kolom No (kolom ini berubah dari nomor urut jadi checkbox saat mode seleksi aktif, tanpa mengubah sistem sticky-column yang sudah ada), dengan checkbox "pilih semua di halaman ini" (mendukung state indeterminate)
  - **Mode Berdasarkan Kriteria** — cari berdasarkan rentang nomor urut (`12` atau `12-18`), nama wajib pajak, alamat objek, atau dikelola oleh; pencarian partial-match (case-insensitive) dengan saran nilai dari data aktual (mencegah salah ketik menghasilkan 0 hasil)
  - Preview daftar yang akan ditandai lunas selalu ditampilkan sebelum eksekusi — tidak ada aksi massal tanpa konfirmasi visual
  - Data yang sudah berstatus lunas otomatis dikecualikan dari pencarian/preview di kedua mode
- `components/ui/Checkbox.tsx` (BARU): komponen checkbox dengan visual kotak kustom, touch target 48×48px, mendukung state indeterminate — mengikuti pola aksesibilitas yang sama dengan `Toggle.tsx` yang sudah ada (native `<input>` disembunyikan via `sr-only`, custom visual di atasnya)
- `lib/firestore.ts`: fungsi `bulkMarkLunas()` (BARU) — menulis perubahan status lunas dan entri `changelog` audit trail untuk banyak record sekaligus lewat Firestore `writeBatch`, dipecah otomatis per 150 record per commit (margin aman di bawah limit 500 operasi/batch Firestore, memperhitungkan bahwa `serverTimestamp()` dan entri changelog masing-masing turut memakan slot operasi). Entri changelog dari fitur ini ditandai `field: 'Status Lunas (Massal)'` agar bisa dibedakan dari perubahan status lunas satu-per-satu di halaman Riwayat
- `app/data/page.tsx`: tombol trigger "Tandai Lunas Massal" (nonaktif otomatis saat data terkunci atau tidak ada data belum-lunas), bar konteks saat mode seleksi aktif menampilkan jumlah tercentang, seleksi otomatis di-reset saat tahun diganti
- **Diverifikasi lewat rendering visual sungguhan** (bukan hanya typecheck/lint) pada viewport mobile 390px — termasuk skenario satu wajib pajak dengan lebih dari satu kewajiban pembayaran, pencarian partial-match, rentang nomor urut, dan pencarian berdasarkan pengelola — sebelum dianggap selesai

#### 🟠 Sumber kebenaran versi aplikasi diperbaiki
- **Temuan**: versi aplikasi sebelumnya tampil tidak konsisten — `package.json` sudah `1.0.2`, README sudah `1.0.2`, namun `app/pengaturan/page.tsx` masih hardcode `APP_VERSION = 'v1.0.0'` dan tidak ikut ter-update di dua rilis sebelumnya (`v1.0.1`, `v1.0.2`)
- **Perbaikan struktural** (bukan sekadar mengganti angka, agar tidak basi lagi di rilis berikutnya): `next.config.ts` sekarang membaca `version` dari `package.json` sekali saat build lewat `env` config Next.js, di-expose sebagai `NEXT_PUBLIC_APP_VERSION`. `app/pengaturan/page.tsx` memakai nilai ini, bukan string hardcode
- **Hasil**: `package.json` kini satu-satunya tempat versi aplikasi perlu diubah — README dan UI Pengaturan otomatis mengikuti. Diverifikasi lewat inspeksi langsung compiled bundle untuk memastikan nilai benar-benar ter-inject saat build, bukan hanya lolos typecheck

---

### v1.0.2 — 2026-08-12
**Scope: Perbaikan 20 dari 21 kerentanan `npm audit` yang tercatat belum selesai di `v1.0.1`**

#### 🟠 Firebase SDK diupgrade — menyelesaikan 20 kerentanan
- `package.json`: `firebase` `^10.14.1` → `^12.17.1` (lompat 2 versi major)
- **Alasan lompat langsung ke v12** (bukan v11 dulu): riset breaking changes resmi Firebase JS SDK menunjukkan satu-satunya breaking change tercatat antara v10–v12 khusus modul **AI Logic** (`functionCallingHandler`, Live API) — fitur yang sama sekali tidak dipakai proyek ini (proyek hanya inisialisasi Firestore + Auth). Tidak ada breaking change tercatat untuk API yang dipakai kode (`initializeFirestore`, `persistentLocalCache`, `persistentMultipleTabManager`, `browserLocalPersistence`, `onSnapshot`)
- **Verifikasi sebelum dianggap selesai**: typecheck (0 error), ESLint (0 error, warning tidak bertambah), production build (15 route sukses), SSR seluruh route utama (200, tanpa error Firebase di log), dan pengecekan langsung bundle JS client-side untuk memastikan fungsi Firestore ter-compile benar — bukan hanya mengandalkan riset breaking-changes
- **Hasil**: seluruh 20 kerentanan yang sebelumnya bersumber dari `undici` (dependency HTTP internal Firebase — 4 advisory: random values tidak cukup acak, unbounded decompression, DoS via sertifikat rusak, parser crash lewat WebSocket) hilang total setelah upgrade

#### 🟡 `xlsx@0.18.5` — kerentanan disengaja TIDAK diperbaiki, didokumentasikan sebagai keputusan sadar
- **Temuan**: SheetJS (pembuat `xlsx`) berhenti publikasi ke npm registry sejak 2022 akibat sengketa dengan npm. Versi yang memperbaiki 2 CVE ini (Prototype Pollution — `GHSA-4r6h-8v6p-xvw6`, fix di `≥0.19.3`; ReDoS — `GHSA-5pgg-2g8v-p4x9`, fix di `≥0.20.2`) **hanya didistribusikan lewat CDN resmi mereka** (`cdn.sheetjs.com`), bukan npm registry biasa
- **Tiga opsi yang dipertimbangkan**:
  1. Install dari tarball CDN resmi (`npm install https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`) — menghilangkan CVE tanpa perlu ubah kode (API sama), namun risikonya tidak bisa diverifikasi penuh: instalasi dari domain non-npm-registry saat build production (Vercel) berpotensi diblokir kebijakan platform, dengan konsekuensi build gagal total — bukan cuma fitur Excel yang terdampak
  2. **(Dipilih)** Biarkan versi saat ini — risiko nyata tapi terbatas: kedua CVE dipicu lewat `XLSX.read()` yang memang dipanggil terhadap file yang diunggah di fitur Import (`components/export-import/SeksiImport.tsx`), namun vector ini butuh akses login sebagai operator desa terlebih dulu — bukan celah yang bisa dieksploitasi publik/anonim
  3. Ganti library total ke `exceljs` — ditolak karena di luar skala perbaikan kerentanan; butuh menulis ulang `SeksiImport.tsx` dan `SeksiExport.tsx` dengan API berbeda total, dengan risiko regresi pada fitur Excel yang sudah production-stable
- **Status**: `xlsx@0.18.5` tetap dipakai. `npm audit` akan terus melaporkan 1 kerentanan high-severity ini sampai ada keputusan untuk mengambil salah satu dari 3 opsi di atas, atau sampai ada rilis npm registry resmi baru dari SheetJS (kemungkinan kecil berdasarkan histori sejak 2022)

---

### v1.0.1 — 2026-08-12

**Scope: Audit menyeluruh (typecheck, lint, integration, security, build), perbaikan 13 error ESLint, upgrade Next.js, konsolidasi dokumentasi**

#### Audit yang dijalankan
- ✅ **TypeScript typecheck** — 0 error, strict mode
- ✅ **ESLint** — 13 error diperbaiki (detail di bawah), 21→15 peringatan sisa (tidak diminta untuk diperbaiki sesi ini)
- ⏭️ **Unit/Vitest** — dilewati; test suite sudah dihapus dari proyek sejak sebelum sesi ini (lihat `v0.5.0`)
- ✅ **Integration/API** — 5 skenario diverifikasi manual terhadap `app/api/auth/session/route.ts` dan `proxy.ts`: redirect tanpa sesi, akses halaman publik, set cookie, akses halaman terproteksi dengan cookie, hapus cookie — semua lolos
- ✅ **Firebase Rules** — audit statis: seluruh path koleksi dan field yang dipakai `lib/firestore.ts` & `lib/changelog.ts` dicocokkan manual terhadap `firestore.rules`, semua konsisten. Emulator live tidak bisa dijalankan karena keterbatasan jaringan lingkungan audit (bukan masalah proyek)
- ⏭️ **E2E/Playwright** — dilewati; tidak ada test E2E di proyek ini, dan browser Playwright tidak bisa diunduh karena keterbatasan jaringan lingkungan audit
- ✅ **Security scan (`npm audit`)** — 21 kerentanan ditemukan, seluruhnya berasal dari `firebase@10.14.1` (termasuk modul Realtime Database yang **tidak dipakai** proyek ini — hanya Firestore + Auth yang diinisialisasi) dan `xlsx@0.18.5` (tidak ada fix tersedia dari upstream). **Belum diperbaiki di rilis ini** atas permintaan eksplisit — berisiko breaking change karena perlu upgrade Firebase SDK 2 versi major (v10→v12). *(Diperbaiki di `v1.0.2` — lihat di bawah)*
- ✅ **Production build & smoke test** — build sukses, 15 route ter-generate benar, seluruh route utama diverifikasi mengembalikan status HTTP yang benar

#### 🟠 Next.js diupgrade
- `package.json`: `next` `^16.2.4` → `^16.3.0`, `eslint-config-next` `16.2.4` → `16.3.0` (disamakan untuk mencegah drift rule ESLint terhadap versi core)
- Diverifikasi: typecheck, lint, dan production build seluruhnya tetap bersih setelah upgrade

#### 🔴 13 Error ESLint `react-hooks/set-state-in-effect` diperbaiki

Rule ini baru aktif otomatis sejak `eslint-config-next@16.2.4`; pola `setState` sinkron di awal `useEffect` yang di-flag sudah ada sejak sebelum sesi ini, bukan regresi baru.

- **`app/login/page.tsx`** — pre-fill kredensial tersimpan: diganti dari `useEffect` + `setState` menjadi lazy `useState(() => ...)` initializer (baca sekali saat mount, localStorage tidak berubah dari luar sehingga aman tanpa `useSyncExternalStore`)
- **`app/riwayat/page.tsx`** — fetch awal saat mount kini memanggil `getChangelog()` langsung, bukan lewat wrapper `fetchData()` yang memanggil `setLoading(true)` sinkron
- **`app/rekap/page.tsx`** — `loading` diubah dari `useState` terpisah menjadi *derived state* (`loadedTahun !== tahun`); ditambahkan juga `cancelled` guard untuk mencegah race condition saat pengguna mengganti tahun dengan cepat
- **`hooks/useDHKP.ts`** — pola derived-state yang sama (`loadedTahun !== tahun`), disesuaikan untuk semantik `onSnapshot` realtime yang bisa emit berkali-kali
- **`hooks/useHistori.ts`** (`useHistoriEntri`) — `loading` di-derive dari `nop !== null && loadedNop !== nop`; cabang `nop === null` tidak lagi memicu subscription/setState sama sekali
- **`hooks/usePetaBlok.ts`** (`usePetaPin`) — pola identik dengan `useHistoriEntri`
- **`app/peta-blok/[blokId]/page.tsx`** — `imgLoading` diubah menjadi derived state (`imgLoadedFor !== blokId`)
- **`components/shared/offline-indicator.tsx`** — ditambahkan `useRef` untuk mendeteksi *transisi* offline→online (bukan sekadar state sesaat) — sekaligus menjadikan logikanya lebih akurat terhadap re-render yang tidak terkait perubahan koneksi
- **`components/dhkp/RecordModal.tsx`** — reset form saat modal dibuka dipindah dari `useEffect` ke pola resmi React "adjusting state during render" (deteksi transisi `open: false→true` langsung di badan komponen). **Catatan perilaku**: form kini tidak lagi ter-reset otomatis jika `maxNomor` berubah *setelah* modal mode-tambah sudah terbuka (mis. operator lain menambah data dari perangkat lain bersamaan) — sebelumnya perilaku ini ada tapi berisiko menimpa isian form yang sedang diketik pengguna; perilaku baru dianggap lebih aman, namun perlu diketahui jika ada ekspektasi berbeda
- **`hooks/useTheme.ts`** dan **`hooks/useIsOnline.ts`** — awalnya dicoba dengan lazy initializer (seperti `login/page.tsx`), namun pendekatan ini **berisiko hydration mismatch** karena nilai `navigator.onLine`/`localStorage` bisa berbeda antara render server (selalu default) dan render client pertama. Diperbaiki dengan **`useSyncExternalStore`** — API React yang memang didesain untuk membaca state dari sistem eksternal (browser API, localStorage) secara hydration-safe, sekaligus menghilangkan kebutuhan `setState` di `useEffect` sama sekali
- **`scripts/inject-sw-hash.js` → `scripts/inject-sw-hash.mjs`** — dikonversi dari CommonJS (`require`) ke ESM (`import`), termasuk penyesuaian `__dirname` (tidak tersedia native di ESM, digantikan `fileURLToPath(import.meta.url)`). File di-rename ke `.mjs` (bukan menambah `"type": "module"` ke `package.json`) untuk menghindari breaking `tailwind.config.js` dan `postcss.config.js` yang masih CommonJS murni. `package.json` script `prebuild` diperbarui mengikuti nama file baru

#### 📄 Konsolidasi dokumentasi
- **`README.md` dijadikan satu-satunya sumber kebenaran dokumentasi.** Sebelumnya ada 3 file (`README.md`, `CHANGES.md`, `readme-dhkp-fix-3.md`) dengan isi yang saling tumpang tindih dan sebagian sudah usang
- **`CHANGES.md` dihapus** — seluruh isinya (log Fase 1 s/d "Audit Fix v5") dipindahkan ke bagian [Riwayat Perubahan](#riwayat-perubahan) ini, dengan penomoran ulang mengikuti SemVer murni (`v0.1.0` s/d `v0.5.0` di bawah)
- **`readme-dhkp-fix-3.md` dihapus** — file ini murni tracker proses kerja per-sesi (checklist, instruksi kerja untuk sesi chat berikutnya), bukan dokumentasi produk. Seluruh substansinya (22 isu yang diperbaiki di Fase 1–4) sudah tercakup lebih detail di log `v0.1.0`–`v0.4.0` di bawah
- **Struktur folder di README disinkronkan penuh dengan kode aktual** — sebelumnya tidak menyebut `app/api/`, `app/histori/`, `app/peta-blok/`, `components/histori/`, `components/peta-blok/`, `components/shared/`, `lib/permissions.ts`, `lib/logger.ts`, `lib/routes.ts`, `lib/imageCompress.ts`, `hooks/useHistori.ts`, `hooks/usePetaBlok.ts`, `hooks/useNetworkStatus.ts`, `hooks/useToggleLock.ts`, dan `tokens/`
- **Tabel tech stack diperbaiki** — sebelumnya masih mencantumkan Vitest sebagai bagian tech stack aktif dan script `npm test`/`npm run coverage` di bagian Scripts, padahal keduanya sudah dihapus total dari proyek
- **`.env.local.example` dibuat** — sebelumnya direferensikan di README namun file-nya tidak ada di proyek; sekarang dibuat sesuai 6 variabel yang divalidasi `lib/env.ts`
- **Klaim `deploy.bat` diperbaiki** — README sebelumnya masih memberi instruksi menjalankan `deploy.bat`, padahal file ini sudah sengaja dihapus sejak `v0.4.0` (F6); bagian Deploy sekarang mencerminkan alur Git manual yang sebenarnya berlaku
- **Ditambahkan bagian [Standar Kode & Design System](#standar-kode--design-system)** — merangkum aturan yang sebelumnya hanya tersebar sebagai catatan informal di `readme-dhkp-fix-3.md` (baris "CATATAN PENTING"), sekarang jadi rujukan permanen untuk kontribusi ke depan
- **Ditambahkan entri `v0.6.0`** di bawah — mendokumentasikan fitur Peta Blok dan Histori Tanah yang sebelumnya tidak tercatat sama sekali di riwayat perubahan manapun, walau sudah ada di kode sejak sebelum sesi audit ini

---

### v0.6.0 — *(tanggal tidak tercatat di riwayat sebelumnya — didokumentasikan retroaktif saat audit v1.0.1)*
**Scope: Fitur Peta Blok dan Histori Tanah**

> Fitur-fitur ini sudah ada di kode saat audit `v1.0.1` dimulai, namun tidak pernah tercatat di `CHANGES.md` sebelumnya. Dicatat di sini berdasarkan kode aktual, tanpa detail tanggal/urutan kerja asli yang sudah tidak terlacak.

#### Peta Blok
- `app/peta-blok/page.tsx` (BARU): daftar blok wilayah
- `app/peta-blok/[blokId]/page.tsx` (BARU): peta interaktif per blok — gambar latar + pin lokasi objek pajak
- `components/peta-blok/PinForm.tsx`, `PinPopup.tsx` (BARU): form tambah/edit pin, popup detail pin
- `hooks/usePetaBlok.ts` (BARU): `usePetaBlokList` (daftar blok) + `usePetaPin` (pin dalam satu blok, realtime subscribe)
- `lib/imageCompress.ts` (BARU): kompresi gambar sebelum disimpan sebagai base64 ke subcollection Firestore
- Firestore: koleksi `petaBlok/{blokId}` + subcollection `pins`, sudah tercakup di `firestore.rules`

#### Histori Tanah
- `app/histori/page.tsx` (BARU): daftar histori tanah per NOP
- `app/histori/[nop]/page.tsx` (BARU): detail entri histori satu NOP — timeline transfer kepemilikan, dengan cetak PDF
- `components/histori/HistoriEntriForm.tsx` (BARU): form tambah/edit entri histori (jenis transfer, luas, pemilik lama/baru)
- `hooks/useHistori.ts` (BARU): `useHistoriList` (daftar NOP dengan histori) + `useHistoriEntri` (entri dalam satu NOP, realtime subscribe)
- Firestore: koleksi `historiTanah/{nop}` + subcollection `entri`, sudah tercakup di `firestore.rules`

---

### v0.5.0 — 2026-05-16
*(sebelumnya tercatat sebagai "Audit Fix v5" di `CHANGES.md`)*
**Scope: 15 temuan dari Audit Penuh v5 — bug aktif, inkonsistensi arsitektur, kualitas kode**

#### 🔴 Bug aktif
- **CSP script-src** — `next.config.ts`: tambah `https://va.vercel-scripts.com` ke `script-src`. Sebelumnya hanya ada di `connect-src` sehingga Vercel Analytics & Speed Insights diam-diam tidak berfungsi di production
- **OfflineIndicator** — `components/shared/offline-indicator.tsx`: pesan offline diperbaiki dari "data akan tersimpan saat online kembali" (tidak akurat — Firestore online-only) menjadi "simpan data ditangguhkan hingga koneksi pulih". Warna diubah dari hex literal ke CSS var. z-index disesuaikan ke hierarki baru
- **z-index konsisten** — token di `tokens/z-index.ts` sudah ada tapi tidak pernah dipakai; sekarang seluruh komponen (Header, Sidebar, offline-indicator, ColumnToggle, ImportPreviewModal, UserDropdown, Modal, Toast) memakai token dengan hierarki jelas
- **Header** — hapus import `User` yang tidak dipakai dari lucide-react

#### 🟠 Inkonsistensi arsitektur
- Header dikonsolidasikan ke `next.config.ts` saja, blok `"headers"` di `vercel.json` dihapus (mencegah duplikasi/konflik)
- Dead prop `allRecords` dihapus dari `RecordTable`
- Dead prop `pageTitle` dihapus dari `AppShell` dan 7 halaman yang memakainya
- Baris artefak `-e` dibersihkan dari `.gitignore`

#### 🟡 Kualitas kode
- Komentar diperkuat di `lib/format.ts` (`formatWaktuRelatif`) dan `lib/permissions.ts` (status "belum dipakai runtime")
- `SeksiKunci.tsx`: dialog konfirmasi dihapus, tombol langsung memanggil `toggleLock` — konsisten dengan Header
- `app/globals.css`: `@tailwind base/components/utilities` (v3) diganti `@import "tailwindcss"` (sintaks resmi v4)

---

### v0.4.0 — 2026-05-14
*(sebelumnya tercatat sebagai "Audit Fix v4")*
**Scope: Semua temuan dari Audit Prompt Desa v4.0.0**

#### 🔴 Kritis
- **Cookie sesi httpOnly** — `app/api/auth/session/route.ts` (BARU): API route server-side untuk set/clear cookie. `lib/auth.ts` diubah memanggil endpoint ini, bukan `document.cookie` langsung. Cookie: `httpOnly=true`, `secure=true` (production), `sameSite='lax'`
- `.input-field`/`.select-field`: `outline: none` diganti `outline: 2px solid transparent` + `outline-offset` — fokus tetap terlihat via box-shadow, aksesibilitas keyboard dipulihkan
- `tsconfig.json` paths dikonfirmasi sudah benar (`"@/*": ["./*"]`), tidak ada perubahan diperlukan

#### 🟠 Penting
- `lib/permissions.ts` (BARU): `hasMinRole()`, `canAccess()`, type `RoleDHKP`, `ROLE_HIERARCHY`
- `public/sw.template.js` + `scripts/inject-sw-hash.js` dikonfirmasi sudah berfungsi
- `components/shared/offline-indicator.tsx` (BARU): banner sticky top saat offline/koneksi pulih, dipasang di `AppShell`
- `SeksiImport.tsx`: `(diff as any)[f]` diganti `(diff as Record<keyof DHKPRecord, unknown>)[f]` — hilangkan `any` tanpa justifikasi
- `html { overflow-x: hidden }` + `body { max-width: 100vw }` — cegah horizontal scroll di mobile

#### 🟡 Perlu fix
- `tailwind.config.js`: extend lengkap dengan semua design tokens
- `tokens/` folder dibuat: `colors.ts`, `typography.ts`, `spacing.ts`, `z-index.ts`, `meta.ts`, `index.ts` — satu sumber kebenaran design system
- `vitest.setup.ts`: mock lengkap untuk `next/navigation`, `next/image`, `@/lib/firebase`, `@/lib/auth`, `@/lib/logger`, `@/lib/firestore` *(dihapus di sesi kemudian — lihat `v1.0.1`)*
- Cookie sesi: `sameSite: 'lax'` — link dari WhatsApp/email tidak lagi minta login ulang
- `aria-label` ditambahkan ke tombol close Toast, ColumnToggle, ImportPreviewModal, tombol lock Header
- **`deploy.bat` dihapus dari proyek**; `.gitignore` menambahkan `deploy.bat` dan `deploy.sh`

#### 🔵 Saran
- Script anti-FOUC di `app/layout.tsx` kini juga cek `window.matchMedia('(prefers-color-scheme: dark)')` sebagai fallback first-visit
- `hooks/useToggleLock.ts` (BARU): eliminasi duplikasi logic antara Header dan SeksiKunci
- `.env.example` di-rename menjadi `.env.local.example` (sesuai konvensi Next.js) *(catatan: file ini kemudian hilang dari proyek sebelum audit `v1.0.1` — sudah dibuat ulang)*

---

### v0.3.0 — 2026-05-10
*(sebelumnya tercatat sebagai "Audit Fix" tanpa nomor versi)*
**Scope: Perbaikan keamanan, aksesibilitas, performa offline, dan kualitas kode**

#### 🔴 Kritis
- **Security Headers HTTP** — `next.config.ts`: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, `Content-Security-Policy` (disesuaikan Firebase + Vercel Analytics), diterapkan ke semua route
- **`firestore.rules`** (BARU): rules per koleksi (`dhkp/{tahun}/records`, `settings`, `changelog`), semua mensyaratkan `request.auth != null`, `changelog` append-only, `createdAt` immutable
- **Cookie flag `Secure`** — `lib/auth.ts`: fungsi `isHttps()` baru, cookie sesi menyertakan `Secure` kondisional (aktif di production HTTPS)

#### 🟠 Penting
- **Firestore offline persistence** — `lib/firebase.ts`: `getFirestore()` diganti `initializeFirestore()` dengan `persistentLocalCache` + `persistentMultipleTabManager()` — data tersimpan di IndexedDB, sync otomatis saat online
- Halaman login: `outline: none` inline dihapus dari input, diganti class `.login-input` dengan focus state eksplisit; `<img>` diganti `next/image`
- Komentar `// reason:` ditambahkan sebelum `any` di `SeksiImport.tsx`
- `formatVal` di halaman riwayat sekarang pakai `formatRupiah` dari `lib/format.ts` — konsisten dengan halaman lain

#### 🟡 Perlu fix
- Import path test file diperbaiki ke alias `@/lib/...` *(test file ini sudah dihapus — lihat `v1.0.1`)*
- `.select-field:focus` mendapat `box-shadow` — konsisten dengan `.input-field:focus`

#### 🔵 Saran
- **Sentry dihapus** — `withSentryConfig`, config client/server/edge, dan dependency `@sentry/nextjs` seluruhnya dibuang (berbayar, memperlambat build)
- Skip link aksesibilitas ditambahkan di `AppShell` (`Langsung ke konten`)
- `manifest.json`: tambah `"lang": "id"` dan `"categories": ["government", "productivity"]`

---

### v0.2.0 — 2026-05-04
*(sebelumnya tercatat sebagai "Fase 4")*
**Scope: Dokumentasi, Dependencies, Monitoring, Testing**

- README.md dan CHANGES.md pertama kali dibuat *(sekarang digabung — lihat `v1.0.1`)*
- Paket `xlsx ^0.18.5` dikonfirmasi sudah versi stabil terbaru saat itu
- Sentry (`@sentry/nextjs`) dipasang lengkap dengan config client/server/edge *(dihapus kembali di `v0.3.0`)*
- Vitest + Testing Library dipasang: `vitest.config.ts`, `vitest.setup.ts`, `lib/__tests__/format.test.ts` (20 kasus), `lib/__tests__/masking.test.ts` (12 kasus), script `test`/`coverage` di `package.json` *(seluruhnya dihapus sebelum audit `v1.0.1` — alasan tidak tercatat di riwayat mana pun, kemungkinan konflik build TypeScript berdasarkan konteks eksternal proyek)*

---

### v0.1.0 — 2026-05-03 s/d 2026-05-04
*(sebelumnya tercatat sebagai "Fase 1", "Fase 2", "Fase 3")*
**Scope: Baseline keamanan, aksesibilitas, dan kualitas kode dari audit awal**

#### Fase 1 — Keamanan Kritis, Masking, Touch Target, Print, Font, TypeScript Strict
- Password plain-text di localStorage dihapus, diganti `browserLocalPersistence` dari Firebase Auth
- `lib/masking.ts` (BARU): `maskNOP()`, `maskNomorInduk()`, diterapkan di `RecordTable` dan preview impor
- Touch target minimum 48px untuk semua tombol
- Print stylesheet komprehensif (`@media print`) ditambahkan
- Font size minimum dinaikkan (`--text-xs: 12px` → `13px`)
- `tsconfig.json`: `strict: false` → `strict: true`, seluruh error TypeScript yang muncul diperbaiki
- `.env.example` (BARU) ditambahkan, `.gitignore` dipastikan mengecualikan `.env.local`

#### Fase 2 — Format Tanggal, Istilah UI, Error Pages, Env Validation, Font, Focus
- `lib/format.ts` di-refactor total: `formatTanggal`, `formatTanggalPendek`, `formatTanggalResmi`, `formatTahunBulan`, `formatTimestamp`, `formatWaktuRelatif`, `todayISO`
- Istilah UI diganti ke bahasa Indonesia non-teknikal ("Dashboard"→"Beranda", "Upload"→"Unggah", dst.)
- `app/error.tsx`, `app/not-found.tsx`, `app/offline/page.tsx` (BARU)
- `lib/env.ts` (BARU): validasi Zod untuk 6 env var Firebase
- Font subsets: `['latin']` → `['latin', 'latin-ext']` — dukung karakter Indonesia
- `:focus-visible` custom ditambahkan di `globals.css`

#### Fase 3 — Form Validation, Refactor File Besar, Kontras Warna, Jarak Tombol
- `types/dhkp.schema.ts` (BARU): Zod schema `recordFormSchema`, diterapkan menggantikan validasi manual di `RecordModal`
- File besar dipecah: `RecordModal.tsx` (355→~130 baris) + `RecordFormFields.tsx` (BARU); halaman pengaturan dan export-import juga dipecah menjadi komponen seksi
- Kontras warna teks diaudit dan diperbaiki untuk lolos WCAG AA
- Jarak antar tombol aksi tabel mobile diperbesar ke 8px

---

### v0.0.0 — Baseline
- Versi awal sebelum siklus perbaikan terdokumentasi dimulai
- Next.js `^16.2.4`, React `^19.2.4`, Firebase `^10.14.1`, TypeScript `^5.9.3`, Tailwind `^4.2.4`
