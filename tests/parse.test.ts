import { describe, expect, it } from 'vitest';
import { formatAngka, parseAngka, parseDesimal, parseStatusLunas, parseTanggal } from '@/lib/parse';

const value = (v: unknown) => ({ kind: 'ok', value: v });

describe('parseAngka', () => {
  it.each([
    ['1.250.000', 1250000], ['25.000', 25000], ['Rp 25.000,00', 25000], ['25000', 25000],
    ['12,5', 12.5], ['0.25', 0.25], ['1,250,000', 1250000], ['-', 0], ['(5.000)', -5000], ['-5000', -5000],
  ])('%s → %d', (input, expected) => expect(parseAngka(input)).toEqual(value(expected)));

  it.each(['abc', '12.34.5', '1,250', '25rb'])('menolak %s', (input) => {
    expect(parseAngka(input)).toEqual({ kind: 'invalid' });
  });

  it('kosong bukan nol', () => expect(parseAngka('  ')).toEqual({ kind: 'empty' }));

  it('hasil format bisa dibaca kembali', () => {
    for (const n of [0, 7, 1000, 1250000, 12.5, -3000]) expect(parseAngka(formatAngka(n))).toEqual(value(n));
  });

  it('hektar selalu desimal', () => {
    expect(parseDesimal('0.250')).toEqual(value(0.25));
    expect(parseDesimal('1,5')).toEqual(value(1.5));
  });
});

describe('parseTanggal', () => {
  it.each(['2026-03-15', '15/03/2026', '15-03-26', '15 Maret 2026'])('%s', (input) => {
    expect(parseTanggal(input)).toEqual(value('2026-03-15'));
  });
  it('nomor seri Excel', () => expect(parseTanggal(46096)).toEqual(value('2026-03-15')));
  it('menolak tanggal mustahil', () => expect(parseTanggal('31/02/2026')).toEqual({ kind: 'invalid' }));
});

describe('parseStatusLunas', () => {
  it('mengenali lunas dan belum, menolak lainnya', () => {
    expect(parseStatusLunas('Lunas')).toEqual(value(true));
    expect(parseStatusLunas('Belum')).toEqual(value(false));
    expect(parseStatusLunas('mungkin')).toEqual({ kind: 'invalid' });
  });
});
