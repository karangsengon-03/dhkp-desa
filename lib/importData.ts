/**
 * lib/importData.ts
 * Membaca isi lembar Excel dan menyusun rencana impor. Fungsi murni.
 *
 * Prinsip: data yang sudah ada hanya diubah pada kolom yang ADA dan TERISI
 * di berkas. Nilai yang tidak terbaca membuat barisnya ditolak.
 */

import type { DHKPRecord } from '@/types';
import { parseAngka, parseStatusLunas, parseTanggal } from './parse';
import {
  diffRecord, FieldChange, FIELD_LABELS, pickRecordData, RECORD_FIELDS, RecordData, RecordField,
} from './record';

const HEADER_ALIASES: Record<RecordField, string[]> = {
  nomor:            ['no', 'nomor', 'nomorurut', 'nourut'],
  nop:              ['nop'],
  nomorInduk:       ['nomorinduk', 'noinduk'],
  namaWajibPajak:   ['namawp', 'namawajibpajak', 'nama'],
  alamatObjekPajak: ['alamatobjekpajak', 'alamatobjekpajakwajibpajak', 'alamatobjek', 'alamat'],
  pajakTerhutang:   ['pajakterhutang', 'pajakterutang', 'pajak'],
  perubahanPajak:   ['perubahanpajak', 'perubahan'],
  statusLunas:      ['statuslunas', 'lunas', 'status'],
  tanggalBayar:     ['tanggalbayar', 'tglbayar'],
  luasTanah:        ['luastanah'],
  luasBangunan:     ['luasbangunan', 'luasbgn'],
  dikelolaOleh:     ['dikelolaoleh', 'dikelola'],
};

export function normalizeHeader(header: unknown): string {
  return String(header ?? '')
    .toLowerCase()
    .replace(/\(m[2²]?\)/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function fieldForHeader(header: unknown): RecordField | null {
  const key = normalizeHeader(header);
  return RECORD_FIELDS.find((f) => HEADER_ALIASES[f].includes(key)) ?? null;
}

export interface ParsedRow {
  /** Nomor baris di Excel (mulai 1) */
  line: number;
  values: Partial<RecordData>;
  errors: string[];
}

export interface ParsedSheet {
  name: string;
  /** Tahun yang terbaca dari nama lembar, mis. "DHKP 2026" */
  tahun: number | null;
  columns: RecordField[];
  rows: ParsedRow[];
}

export interface RawSheet {
  name: string;
  rows: unknown[][];
}

function findHeader(rows: unknown[][]): { index: number; map: Map<number, RecordField> } | null {
  for (let i = 0; i < Math.min(10, rows.length); i++) {
    const map = new Map<number, RecordField>();
    const used = new Set<RecordField>();
    (rows[i] ?? []).forEach((cell, col) => {
      const field = fieldForHeader(cell);
      if (field && !used.has(field)) { map.set(col, field); used.add(field); }
    });
    if (used.has('nop') && used.size >= 2) return { index: i, map };
  }
  return null;
}

function quote(value: unknown): string {
  return `"${String(value).slice(0, 30)}"`;
}

function parseRow(cells: unknown[], map: Map<number, RecordField>, line: number): ParsedRow {
  const values: Partial<RecordData> = {};
  const errors: string[] = [];
  const set = values as Record<RecordField, unknown>;

  map.forEach((field, col) => {
    const cell = cells[col];
    if (cell === undefined || cell === null || String(cell).trim() === '') return;
    const fail = () => errors.push(`${FIELD_LABELS[field]} tidak terbaca: ${quote(cell)}`);

    switch (field) {
      case 'nomor':
      case 'pajakTerhutang':
      case 'perubahanPajak':
      case 'luasTanah':
      case 'luasBangunan': {
        const p = parseAngka(cell);
        if (p.kind === 'invalid') fail();
        else if (p.kind === 'ok') {
          if (p.value < 0 && field !== 'perubahanPajak') errors.push(`${FIELD_LABELS[field]} tidak boleh negatif`);
          else set[field] = p.value;
        }
        break;
      }
      case 'statusLunas': {
        const p = parseStatusLunas(cell);
        if (p.kind === 'invalid') fail();
        else if (p.kind === 'ok') set[field] = p.value;
        break;
      }
      case 'tanggalBayar': {
        const p = parseTanggal(cell);
        if (p.kind === 'invalid') fail();
        else if (p.kind === 'ok') set[field] = p.value;
        break;
      }
      case 'nop': {
        if (typeof cell === 'number' && !Number.isSafeInteger(cell)) {
          errors.push('NOP tersimpan sebagai angka di Excel sehingga digitnya berubah. Ubah kolom NOP ke format Teks.');
        }
        set[field] = String(cell).trim();
        break;
      }
      default:
        set[field] = String(cell).trim();
    }
  });

  if (!values.nop) errors.push('NOP kosong');
  // Status "Belum" berarti tidak ada tanggal bayar
  if (values.statusLunas === false) values.tanggalBayar = '';

  return { line, values, errors };
}

export function parseSheets(sheets: RawSheet[]): ParsedSheet[] {
  const result: ParsedSheet[] = [];
  for (const sheet of sheets) {
    const header = findHeader(sheet.rows);
    if (!header) continue;
    const rows: ParsedRow[] = [];
    const seen = new Map<string, number>();
    sheet.rows.slice(header.index + 1).forEach((cells, i) => {
      if (!(cells ?? []).some((c) => c !== '' && c !== null && c !== undefined)) return;
      const row = parseRow(cells, header.map, header.index + i + 2);
      const nop = row.values.nop;
      if (nop) {
        const first = seen.get(nop);
        if (first !== undefined) row.errors.push(`NOP sama dengan baris ${first}`);
        else seen.set(nop, row.line);
      }
      rows.push(row);
    });
    if (rows.length === 0) continue;
    const year = sheet.name.match(/(?:19|20)\d{2}/);
    result.push({
      name: sheet.name,
      tahun: year ? Number(year[0]) : null,
      columns: [...header.map.values()],
      rows,
    });
  }
  return result;
}

export type ImportAction = 'baru' | 'ubah' | 'sama' | 'error';

export interface PlanRow {
  line: number;
  tahun: number;
  action: ImportAction;
  /** ID data yang sudah ada (untuk "ubah") */
  id?: string;
  nop: string;
  nama: string;
  /** "baru": seluruh field. "ubah": hanya field yang berubah. */
  data: Partial<RecordData>;
  changes: FieldChange[];
  errors: string[];
}

export function planImport(rows: ParsedRow[], existing: DHKPRecord[], tahun: number): PlanRow[] {
  const byNop = new Map<string, DHKPRecord[]>();
  for (const r of existing) {
    const nop = r.nop.trim();
    if (!nop) continue;
    byNop.set(nop, [...(byNop.get(nop) ?? []), r]);
  }
  let maxNomor = existing.reduce((max, r) => Math.max(max, r.nomor || 0), 0);
  for (const row of rows) maxNomor = Math.max(maxNomor, row.values.nomor ?? 0);

  return rows.map((row): PlanRow => {
    const nop = row.values.nop ?? '';
    const matches = byNop.get(nop) ?? [];
    const current = matches[0];
    const errors = [...row.errors];
    if (matches.length > 1) errors.push('NOP ini tercatat lebih dari sekali di data yang ada');
    if (!current && !row.values.namaWajibPajak) errors.push('Nama WP kosong');

    const base = {
      line: row.line,
      tahun,
      nop,
      nama: row.values.namaWajibPajak ?? current?.namaWajibPajak ?? '',
      errors,
    };
    if (errors.length > 0) return { ...base, action: 'error', data: {}, changes: [] };

    if (!current) {
      const nomor = row.values.nomor || ++maxNomor;
      return { ...base, action: 'baru', data: pickRecordData({ ...row.values, nomor }), changes: [] };
    }

    const changes = diffRecord(current, row.values);
    if (changes.length === 0) return { ...base, action: 'sama', id: current.id, data: {}, changes };
    const data = Object.fromEntries(changes.map((c) => [c.field, c.to])) as Partial<RecordData>;
    return { ...base, action: 'ubah', id: current.id, data, changes };
  });
}
