import { describe, expect, it } from 'vitest';
import { tahunList } from '@/lib/years';
import { historiDocId } from '@/lib/ids';
import { escapeHtml, historiPrintHtml } from '@/lib/printHistori';
import { redactText, redactUrl } from '@/lib/redact';
import { countLines, paginate, ROWS_PER_PAGE } from '@/lib/printLayout';
import { record } from './fixtures';

describe('tahun', () => {
  it('tahun depan baru muncul pada bulan Desember', () => {
    expect(tahunList(new Date(2026, 10, 30))[0]).toBe(2026);
    expect(tahunList(new Date(2026, 11, 1))[0]).toBe(2027);
    expect(tahunList(new Date(2026, 11, 1))).toHaveLength(6);
  });
});

describe('ID histori', () => {
  it('tidak pernah mengandung "/" dan tetap unik', () => {
    expect(historiDocId('35.11/1')).toBe('35.11%2F1');
    expect(historiDocId('35.11%2F1')).not.toBe(historiDocId('35.11/1'));
    expect(historiDocId('35.11-1')).toBe('35.11-1');
  });
});

describe('cetak histori', () => {
  it('isian pengguna tidak menjadi HTML', () => {
    const jahat = '<img src=x onerror=alert(1)>';
    const html = historiPrintHtml(
      { nop: jahat, nomorLetterC: jahat, nomorPersil: '', kelasLahan: '', isLocked: false, createdBy: 'a' },
      [],
    );
    expect(html).not.toContain('<img');
    expect(html).toContain(escapeHtml(jahat));
  });
});

describe('penyamaran', () => {
  it('membuang NOP dari URL dan teks', () => {
    expect(redactUrl('https://x.test/histori/35.11.150-0015.0?a=1')).toBe('https://x.test/histori/[nop]');
    expect(redactUrl('https://x.test/data?nop=35.11')).toBe('https://x.test/data');
    expect(redactText('gagal 35.11.150.006.002-0015.0 oleh a@b.co')).toBe('gagal [angka] oleh [email]');
  });
});

describe('halaman cetak DHKP', () => {
  const data = (n: number, nama?: string) =>
    Array.from({ length: n }, (_, i) => record(i + 1, nama ? { namaWajibPajak: nama } : {}));

  it('baris pendek: 20 per halaman', () => {
    const pages = paginate(data(40));
    expect(pages.map((p) => p.records.length)).toEqual([ROWS_PER_PAGE, ROWS_PER_PAGE]);
  });

  it('nama panjang: lebih sedikit baris per halaman, tidak ada yang hilang', () => {
    const pages = paginate(data(40, 'Siti Nurhalimah Binti Haji Abdul Karim Wiryosudarmo Almarhum Ahli Waris'));
    expect(pages.every((p) => p.records.length < ROWS_PER_PAGE)).toBe(true);
    expect(pages.flatMap((p) => p.records)).toHaveLength(40);
  });

  it('menghitung baris teks', () => {
    expect(countLines('', 10)).toBe(1);
    expect(countLines('satu dua tiga', 8)).toBe(2);
    expect(countLines('abcdefghijklmnopqrstu', 10)).toBe(3);
  });
});
