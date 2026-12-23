'use client';

import { useState, useMemo } from 'react';
import { CheckCheck, Search, AlertCircle, Loader2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { DHKPRecord } from '@/types';
import { formatRupiah } from '@/lib/format';
import { bulkMarkLunas, PartialWriteError } from '@/lib/firestore';
import { savedMessage } from '@/lib/write';
import { useToast } from '@/components/ui/Toast';

type Kriteria = 'nomor' | 'namaWajibPajak' | 'alamatObjekPajak' | 'dikelolaOleh';
type Mode = 'manual' | 'kriteria';

const KRITERIA_LABEL: Record<Kriteria, string> = {
  nomor:              'Nomor Urut',
  namaWajibPajak:     'Nama Wajib Pajak',
  alamatObjekPajak:   'Alamat Objek',
  dikelolaOleh:       'Dikelola Oleh',
};

interface BulkMarkLunasModalProps {
  open: boolean;
  onClose: () => void;
  /** Semua record belum-lunas di tahun aktif (sebelum filter/paginasi) — sumber pencarian & preview */
  records: DHKPRecord[];
  /** ID record yang sudah dicentang manual dari tabel (mode manual) */
  manualSelectedIds: Set<string>;
  tahun: number;
  onDone: () => void;
}

/** Parse input rentang nomor urut: "12" → [12,12], "12-18" → [12,18] */
function parseNomorRange(input: string): [number, number] | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const rangeMatch = trimmed.match(/^(\d+)\s*-\s*(\d+)$/);
  if (rangeMatch) {
    const a = parseInt(rangeMatch[1], 10);
    const b = parseInt(rangeMatch[2], 10);
    return a <= b ? [a, b] : [b, a];
  }
  const single = parseInt(trimmed, 10);
  return Number.isNaN(single) ? null : [single, single];
}

export function BulkMarkLunasModal({
  open, onClose, records, manualSelectedIds, tahun, onDone,
}: BulkMarkLunasModalProps) {
  const { showToast } = useToast();
  const [mode, setMode]         = useState<Mode>('manual');
  const [kriteria, setKriteria] = useState<Kriteria>('namaWajibPajak');
  const [queryText, setQueryText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Hanya record yang BELUM lunas yang relevan — sudah lunas tidak ada gunanya ditandai ulang
  const belumLunas = useMemo(() => records.filter(r => !r.statusLunas), [records]);

  // Saran nilai unik untuk kolom teks (nama/alamat/dikelola), dari data belum-lunas saja
  const suggestions = useMemo(() => {
    if (kriteria === 'nomor') return [];
    const values = new Set<string>();
    for (const r of belumLunas) {
      const v = r[kriteria as Exclude<Kriteria, 'nomor'>];
      if (v && v.trim()) values.add(v.trim());
    }
    return Array.from(values).sort((a, b) => a.localeCompare(b, 'id'));
  }, [belumLunas, kriteria]);

  // Saran yang cocok dengan ketikan saat ini (partial-match, case-insensitive)
  const filteredSuggestions = useMemo(() => {
    if (kriteria === 'nomor' || !queryText.trim()) return suggestions.slice(0, 8);
    const q = queryText.toLowerCase();
    return suggestions.filter(v => v.toLowerCase().includes(q)).slice(0, 8);
  }, [suggestions, queryText, kriteria]);

  // Record yang match kriteria saat ini — inilah yang akan ditandai lunas
  const matched: DHKPRecord[] = useMemo(() => {
    if (mode === 'manual') {
      return belumLunas.filter(r => manualSelectedIds.has(r.id));
    }
    if (!queryText.trim()) return [];
    if (kriteria === 'nomor') {
      const range = parseNomorRange(queryText);
      if (!range) return [];
      const [min, max] = range;
      return belumLunas.filter(r => r.nomor >= min && r.nomor <= max);
    }
    const q = queryText.toLowerCase();
    return belumLunas.filter(r => (r[kriteria] || '').toLowerCase().includes(q));
  }, [mode, belumLunas, manualSelectedIds, kriteria, queryText]);

  const totalPajakMatched = matched.reduce((s, r) => s + r.pajakTerhutang, 0);

  function handleModeSwitch(next: Mode) {
    setMode(next);
    setQueryText('');
  }

  function handleClose() {
    if (submitting) return;
    setQueryText('');
    setMode('manual');
    onClose();
  }

  async function handleSubmit() {
    if (matched.length === 0) return;
    setSubmitting(true);
    try {
      const { done, status } = await bulkMarkLunas(tahun, matched);
      showToast(savedMessage(status, `${done} data berhasil ditandai lunas`), 'success');
      onDone();
      setQueryText('');
      setMode('manual');
      onClose();
    } catch (error) {
      showToast(
        error instanceof PartialWriteError && error.done > 0
          ? `Hanya ${error.done} data yang tersimpan. Periksa sisanya lalu ulangi.`
          : 'Gagal menandai lunas. Periksa apakah data sedang dikunci.',
        'danger',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={handleClose} title="Tandai Lunas Massal" size="full">
      <div className="flex flex-col gap-4">

        {/* Tab switcher — mode Manual vs Kriteria */}
        <div style={{ display: 'flex', gap: 6, background: 'var(--c-surface-2)', padding: 4, borderRadius: 'var(--r-md)' }}>
          <TabButton active={mode === 'manual'}   onClick={() => handleModeSwitch('manual')}   label={`Dicentang (${manualSelectedIds.size})`} />
          <TabButton active={mode === 'kriteria'} onClick={() => handleModeSwitch('kriteria')} label="Berdasarkan Kriteria" />
        </div>

        {mode === 'manual' ? (
          <ManualModeInfo count={manualSelectedIds.size} />
        ) : (
          <KriteriaForm
            kriteria={kriteria}
            onKriteriaChange={(k) => { setKriteria(k); setQueryText(''); }}
            queryText={queryText}
            onQueryChange={setQueryText}
            suggestions={filteredSuggestions}
          />
        )}

        {/* Preview hasil */}
        <PreviewList matched={matched} mode={mode} hasQuery={mode === 'kriteria' && queryText.trim().length > 0} />

        {/* Ringkasan total pajak yang akan ditandai lunas */}
        {matched.length > 0 && (
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '12px 14px', borderRadius: 'var(--r-md)',
            background: 'var(--c-ok-soft)', border: '1px solid var(--c-ok)',
          }}>
            <span style={{ fontSize: 'var(--t-sm)', fontWeight: 600, color: 'var(--c-t2)' }}>
              {matched.length} data akan ditandai lunas
            </span>
            <span style={{ fontSize: 'var(--t-base)', fontWeight: 800, color: 'var(--c-ok)', whiteSpace: 'nowrap' }}>
              {formatRupiah(totalPajakMatched)}
            </span>
          </div>
        )}

        {/* Aksi */}
        <div className="flex gap-3">
          <Button variant="ghost" className="flex-1" onClick={handleClose} disabled={submitting}>
            Batal
          </Button>
          <Button
            variant="primary"
            className="flex-1"
            onClick={handleSubmit}
            disabled={matched.length === 0 || submitting}
          >
            {submitting ? (
              <><Loader2 size={15} className="animate-spin" /> Menandai...</>
            ) : (
              <><CheckCheck size={15} /> Tandai Lunas ({matched.length})</>
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/* ── Sub-components ─────────────────────────────────────────────── */

function TabButton({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      style={{
        flex: 1, height: 44, borderRadius: 'var(--r-sm)', border: 'none',
        background: active ? 'var(--c-surface)' : 'transparent',
        color: active ? 'var(--c-brand)' : 'var(--c-t3)',
        fontWeight: 700, fontSize: 'var(--t-sm)', cursor: 'pointer',
        boxShadow: active ? '0 1px 3px rgba(0,0,0,0.12)' : 'none',
        transition: 'all 150ms ease',
      }}
    >
      {label}
    </button>
  );
}

function ManualModeInfo({ count }: { count: number }) {
  if (count > 0) {
    return (
      <p style={{ fontSize: 'var(--t-sm)', color: 'var(--c-t3)', textAlign: 'center', padding: '4px 0' }}>
        Menandai lunas <strong style={{ color: 'var(--c-t1)' }}>{count} data</strong> yang sudah Anda centang di tabel.
      </p>
    );
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '20px 12px', textAlign: 'center' }}>
      <AlertCircle size={22} style={{ color: 'var(--c-t4)' }} />
      <p style={{ fontSize: 'var(--t-sm)', color: 'var(--c-t3)' }}>
        Belum ada data dicentang. Tutup modal ini, centang kotak di kolom kiri tabel, lalu buka lagi — atau gunakan tab <strong>Berdasarkan Kriteria</strong>.
      </p>
    </div>
  );
}

function KriteriaForm({ kriteria, onKriteriaChange, queryText, onQueryChange, suggestions }: {
  kriteria: Kriteria;
  onKriteriaChange: (k: Kriteria) => void;
  queryText: string;
  onQueryChange: (v: string) => void;
  suggestions: string[];
}) {
  return (
    <div className="flex flex-col gap-3">
      {/* Pilih kriteria — grid 2x2 di mobile agar semua touch target tetap besar */}
      <div>
        <label className="font-medium mb-1.5 block" style={{ color: 'var(--c-t3)', fontSize: 'var(--t-xs)' }}>
          Cari berdasarkan
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {(Object.keys(KRITERIA_LABEL) as Kriteria[]).map((k) => (
            <button
              key={k}
              onClick={() => onKriteriaChange(k)}
              style={{
                height: 44, borderRadius: 'var(--r-sm)',
                border: `1.5px solid ${kriteria === k ? 'var(--c-brand)' : 'var(--c-border)'}`,
                background: kriteria === k ? 'var(--c-brand-soft)' : 'var(--c-surface)',
                color: kriteria === k ? 'var(--c-brand)' : 'var(--c-t2)',
                fontWeight: 600, fontSize: 'var(--t-xs)', cursor: 'pointer',
                padding: '0 8px',
              }}
            >
              {KRITERIA_LABEL[k]}
            </button>
          ))}
        </div>
      </div>

      {/* Input pencarian */}
      <div>
        <label className="font-medium mb-1.5 block" style={{ color: 'var(--c-t3)', fontSize: 'var(--t-xs)' }}>
          {kriteria === 'nomor' ? 'Nomor urut (contoh: 12 atau 12-18)' : `Ketik sebagian ${KRITERIA_LABEL[kriteria].toLowerCase()}`}
        </label>
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--c-t4)' }} />
          <input
            className="input-field"
            style={{ paddingLeft: 36 }}
            inputMode={kriteria === 'nomor' ? 'numeric' : 'text'}
            placeholder={kriteria === 'nomor' ? 'mis. 5-20' : 'mis. Sutopo'}
            value={queryText}
            onChange={(e) => onQueryChange(e.target.value)}
          />
        </div>

        {/* Saran nilai — hanya untuk kriteria teks */}
        {kriteria !== 'nomor' && suggestions.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            {suggestions.map((s) => (
              <button
                key={s}
                onClick={() => onQueryChange(s)}
                style={{
                  height: 32, padding: '0 10px', borderRadius: 'var(--r-full)',
                  border: '1px solid var(--c-border)', background: 'var(--c-surface-2)',
                  color: 'var(--c-t2)', fontSize: 12, fontWeight: 500, cursor: 'pointer',
                  whiteSpace: 'nowrap', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis',
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PreviewList({ matched, mode, hasQuery }: { matched: DHKPRecord[]; mode: Mode; hasQuery: boolean }) {
  if (mode === 'kriteria' && !hasQuery) return null;

  if (matched.length === 0) {
    return (
      <div style={{ padding: '20px 12px', textAlign: 'center', color: 'var(--c-t4)', fontSize: 'var(--t-sm)' }}>
        Tidak ada data belum-lunas yang cocok.
      </div>
    );
  }

  return (
    <div style={{ border: '1px solid var(--c-border)', borderRadius: 'var(--r-md)', overflow: 'hidden' }}>
      <div style={{
        padding: '8px 12px', background: 'var(--c-surface-2)',
        fontSize: 'var(--t-xs)', fontWeight: 700, color: 'var(--c-t3)', textTransform: 'uppercase', letterSpacing: '0.03em',
      }}>
        Preview — akan ditandai lunas
      </div>
      <div style={{ maxHeight: 220, overflowY: 'auto' }}>
        {matched.map((r, i) => (
          <div
            key={r.id}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '10px 12px', gap: 10,
              borderTop: i > 0 ? '1px solid var(--c-border)' : 'none',
              background: i % 2 === 0 ? 'var(--c-surface)' : 'var(--c-surface-2)',
            }}
          >
            <div style={{ minWidth: 0 }}>
              <p style={{ fontSize: 'var(--t-sm)', fontWeight: 600, color: 'var(--c-t1)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {r.namaWajibPajak}
              </p>
              <p style={{ fontSize: 'var(--t-xs)', color: 'var(--c-t4)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                No. {r.nomor} &bull; {r.alamatObjekPajak || '-'}
              </p>
            </div>
            <span style={{ fontSize: 'var(--t-sm)', fontWeight: 700, color: 'var(--c-brand-mid)', whiteSpace: 'nowrap', flexShrink: 0 }}>
              {formatRupiah(r.pajakTerhutang)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
