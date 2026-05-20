export interface DHKPRecord {
  id: string;
  nomor: number;
  nop: string;
  nomorInduk: string;
  namaWajibPajak: string;
  alamatObjekPajak: string;
  pajakTerhutang: number;
  statusLunas: boolean;
  perubahanPajak: number;
  tanggalBayar: string;
  luasTanah: number;
  luasBangunan: number;
  dikelolaOleh: string;
  tahun: number;
  createdAt?: { seconds: number; nanoseconds: number };
  updatedAt?: { seconds: number; nanoseconds: number };
}

export interface GlobalLock {
  isLocked: boolean;
  lockedBy: string;
  lockedAt?: { seconds: number; nanoseconds: number };
}

export interface AppInfo {
  kecamatan: string;
  desaKelurahan: string;
  tempatPembayaran: string;
  propinsi: string;
  kotaKab: string;
  logoKiri: string;
  logoKanan: string;
}

export interface ChangelogEntry {
  id: string;
  recordId: string;
  tahun: number;
  namaWajibPajak: string;
  editedBy: string;
  editedAt: { seconds: number; nanoseconds: number };
  field: string;
  nilaiLama: string | number | boolean;
  nilaiBaru: string | number | boolean;
}

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
}

export type ToastType = 'success' | 'danger' | 'warning' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
}

// ── Peta Blok ─────────────────────────────────────────────────

export interface PetaBlok {
  id: string;
  nama: string;
  isLocked: boolean;
  hasImage: boolean;
  pinCount: number;          // denormalized untuk tampilan daftar
  createdAt?: { seconds: number; nanoseconds: number };
  updatedAt?: { seconds: number; nanoseconds: number };
  createdBy: string;
}

export interface PetaPin {
  id: string;
  xPct: number;              // koordinat X dalam % (0–100) relatif ke gambar
  yPct: number;              // koordinat Y dalam % (0–100) relatif ke gambar
  angkaPeta: number;         // angka yang tercetak di peta blok fisik
  nops: string[];            // daftar NOP DHKP terkait (bisa lebih dari 1)
  catatan: string;
  createdAt?: { seconds: number; nanoseconds: number };
  updatedAt?: { seconds: number; nanoseconds: number };
  createdBy: string;
}

// ── Histori Tanah ─────────────────────────────────────────────

export type StatusPengelola = 'Pemilik' | 'Penyewa' | 'Gadai' | 'Penggarap';

export type JenisPeralihan =
  | 'Jual Beli'
  | 'Waris'
  | 'Hibah'
  | 'Gadai'
  | 'Sewa'
  | 'Pemecahan'
  | 'Penggabungan'
  | 'Pembebasan'
  | 'Lainnya';

export type SatuanLuas = 'ha' | 'm2';

export interface HistoriTanah {
  nop: string;               // NOP DHKP (key utama); boleh manual jika tanah belum di DHKP
  nomorLetterC: string;
  nomorPersil: string;
  kelasLahan: string;
  isLocked: boolean;
  createdAt?: { seconds: number; nanoseconds: number };
  updatedAt?: { seconds: number; nanoseconds: number };
  createdBy: string;
}

export interface HistoriEntri {
  id: string;
  urutan: number;             // urutan kronologis; tertinggi = paling baru / saat ini
  namaPemilik: string;        // nama pemilik sah pada periode ini
  namaWajibPajak: string;     // nama di SPPT/DHKP (bisa berbeda dengan pemilik)
  namaPengelola: string;      // pemegang aktual (pemilik / penyewa / penggadai)
  statusPengelola: StatusPengelola;
  tahunMulai: string;
  tahunBerakhir: string;      // '' = masih berlaku / saat ini
  luas: {
    nilai: number;
    satuan: SatuanLuas;
  };
  peralihan: {
    jenis: JenisPeralihan;
    dariNama: string;          // pihak yang menyerahkan
    kepadaNama: string;        // pihak yang menerima
    catatan: string;           // keterangan bebas (harga, saksi, dll.)
  };
  editedBy: string;
  createdAt?: { seconds: number; nanoseconds: number };
  updatedAt?: { seconds: number; nanoseconds: number };
}
