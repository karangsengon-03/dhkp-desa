/**
 * lib/imageCompress.ts
 * Kompresi gambar client-side menggunakan Canvas API.
 *
 * Digunakan untuk kompres foto peta blok (3–8 MB) menjadi ~150–250 KB
 * sebelum disimpan sebagai base64 di Firestore (batas 1 MB/dokumen).
 *
 * Tidak ada dependensi eksternal — murni Web API.
 */

export interface CompressResult {
  dataUrl: string;   // base64 data URL siap pakai sebagai <img src>
  sizeKB: number;    // ukuran output dalam KB
  width: number;
  height: number;
}

/**
 * Kompres file gambar menjadi base64 JPEG.
 *
 * @param file       File dari <input type="file">
 * @param maxWidth   Lebar maksimum output (default: 1500px — cukup untuk baca angka peta)
 * @param quality    Kualitas JPEG 0–1 (default: 0.80)
 */
export function compressImage(
  file: File,
  maxWidth = 1500,
  quality = 0.80,
): Promise<CompressResult> {
  return new Promise((resolve, reject) => {
    // Validasi tipe file
    if (!file.type.startsWith('image/')) {
      reject(new Error('File harus berupa gambar (JPEG, PNG, atau WebP).'));
      return;
    }

    const reader = new FileReader();

    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));

    reader.onload = (readerEvent) => {
      const img = new Image();

      img.onerror = () => reject(new Error('Gagal memuat gambar. Pastikan file tidak rusak.'));

      img.onload = () => {
        // Hitung dimensi output (pertahankan rasio aspek)
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement('canvas');
        canvas.width  = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak didukung browser ini.'));
          return;
        }

        // Gambar putih sebagai background (jika PNG transparan)
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);

        // Hitung ukuran output: base64 length → bytes → KB
        const base64Data = dataUrl.split(',')[1] ?? '';
        const sizeKB     = Math.round((base64Data.length * 3) / 4 / 1024);

        resolve({ dataUrl, sizeKB, width, height });
      };

      img.src = readerEvent.target!.result as string;
    };

    reader.readAsDataURL(file);
  });
}

/** Format ukuran file untuk ditampilkan ke user */
export function formatFileSize(kb: number): string {
  if (kb < 1024) return `${kb} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}
