'use client';

import { useState, useRef, useEffect } from 'react';
import { Columns, Check } from 'lucide-react';
import { zIndex } from '@/tokens';

export type ColKey =
  | 'nop' | 'nomorInduk' | 'namaWajibPajak' | 'alamatObjekPajak'
  | 'pajakTerhutang' | 'perubahanPajak' | 'statusLunas' | 'tanggalBayar'
  | 'luasTanah' | 'luasBangunan' | 'dikelolaOleh';

const COL_LABELS: Record<ColKey, string> = {
  nop:              'NOP',
  nomorInduk:       'No. Induk',
  namaWajibPajak:   'Nama Wajib Pajak',
  alamatObjekPajak: 'Alamat Objek',
  pajakTerhutang:   'Pajak Terhutang',
  perubahanPajak:   'Perubahan Pajak',
  statusLunas:      'Status Lunas',
  tanggalBayar:     'Tanggal Bayar',
  luasTanah:        'Luas Tanah',
  luasBangunan:     'Luas Bangunan',
  dikelolaOleh:     'Dikelola Oleh',
};

export const ALL_COLS: ColKey[] = Object.keys(COL_LABELS) as ColKey[];

const LS_KEY = 'dhkp_visible_cols';

export function useVisibleCols() {
  const [visible, setVisible] = useState<Set<ColKey>>(() => {
    try {
      const saved = localStorage.getItem(LS_KEY);
      if (saved) return new Set(JSON.parse(saved) as ColKey[]);
    } catch { /* ignore */ }
    return new Set(ALL_COLS);
  });

  function toggle(col: ColKey) {
    setVisible(prev => {
      const next = new Set(prev);
      if (next.has(col)) {
        if (next.size <= 2) return prev;
        next.delete(col);
      } else {
        next.add(col);
      }
      localStorage.setItem(LS_KEY, JSON.stringify([...next]));
      return next;
    });
  }

  function showAll() {
    setVisible(new Set(ALL_COLS));
    localStorage.removeItem(LS_KEY);
  }

  return { visible, toggle, showAll };
}

interface ColumnToggleProps {
  visible: Set<ColKey>;
  onToggle: (col: ColKey) => void;
  onShowAll: () => void;
}

export function ColumnToggle({ visible, onToggle, onShowAll }: ColumnToggleProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Tutup saat klik di luar container
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const hiddenCount = ALL_COLS.length - visible.size;

  return (
    /* Container relative — dropdown absolute di dalamnya, stabil tidak pindah */
    <div ref={containerRef} style={{ position: 'relative', flexShrink: 0 }}>
      {/* Tombol trigger */}
      <button
        onClick={() => setOpen(v => !v)}
        aria-label={`Atur kolom — ${hiddenCount > 0 ? hiddenCount + ' disembunyikan' : 'semua tampil'}`}
        aria-expanded={open}
        aria-haspopup="listbox"
        style={{
          display: 'flex', alignItems: 'center', gap: 6,
          height: 'var(--touch)', padding: '0 14px',
          background: open ? 'var(--c-brand)' : 'var(--c-surface)',
          color: open ? 'var(--c-inv)' : 'var(--c-t2)',
          border: `1.5px solid ${open ? 'var(--c-brand-icon)' : 'var(--c-border-md)'}`,
          borderRadius: 8, fontSize: 14, fontWeight: 600,
          cursor: 'pointer', whiteSpace: 'nowrap',
          transition: 'all 150ms ease',
        }}
      >
        <Columns size={15} />
        Kolom
        {hiddenCount > 0 && (
          <span style={{
            background: 'var(--c-accent)', color: 'var(--c-accent-text)',
            fontSize: 11, fontWeight: 800,
            padding: '1px 6px', borderRadius: 99, marginLeft: 2,
          }}>
            -{hiddenCount}
          </span>
        )}
      </button>

      {/* Panel dropdown — absolute, right-aligned, TIDAK bergeser saat scroll */}
      {open && (
        <div
          role="listbox"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            width: 220,
            zIndex: zIndex.popover,
            background: 'var(--c-surface)',
            border: '1px solid var(--c-border-md)',
            borderRadius: 10,
            boxShadow: '0 8px 32px rgba(0,0,0,0.20)',
            overflow: 'hidden',
          }}
        >
          {/* Header panel */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '10px 14px 8px',
            borderBottom: '1px solid var(--c-border)',
          }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--c-t1)' }}>Pilih Kolom</span>
            <button
              onClick={onShowAll}
              style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-brand-icon)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
            >
              Tampilkan Semua
            </button>
          </div>

          {/* Daftar kolom */}
          <div style={{ maxHeight: 300, overflowY: 'auto' }}>
            {ALL_COLS.map((col) => {
              const on = visible.has(col);
              return (
                <button
                  key={col}
                  onClick={() => onToggle(col)}
                  role="option"
                  aria-selected={on}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    width: '100%', padding: '9px 14px',
                    background: on ? 'var(--c-brand-soft)' : 'transparent',
                    border: 'none', borderBottom: '1px solid var(--c-border)',
                    cursor: 'pointer', textAlign: 'left',
                    transition: 'background 100ms',
                  }}
                >
                  <div style={{
                    width: 18, height: 18, borderRadius: 4, flexShrink: 0,
                    border: `2px solid ${on ? 'var(--c-brand-icon)' : 'var(--c-border-md)'}`,
                    background: on ? 'var(--c-brand-icon)' : 'transparent',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    transition: 'all 100ms',
                  }}>
                    {on && <Check size={11} color="white" strokeWidth={3} />}
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--c-t2)' }}>
                    {COL_LABELS[col]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
