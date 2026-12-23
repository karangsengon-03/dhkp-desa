import { formatRupiah } from '@/lib/format';

/** Jumlah pajak terhutang halaman ini dan kumulatifnya, dipakai tabel maupun kartu */
export function PageTotals({ page, running }: { page: number; running: number }) {
  return (
    <div className="card" style={{ overflow: 'hidden', marginTop: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 16px' }}>
        <span style={{ fontSize: 'var(--t-xs)', fontWeight: 600, color: 'var(--c-t2)' }}>Total Halaman Ini</span>
        <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--c-t1)', whiteSpace: 'nowrap' }}>{formatRupiah(page)}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 16px', background: 'var(--c-hero)' }}>
        <span style={{ fontSize: 'var(--t-xs)', fontWeight: 700, color: 'var(--c-inv)' }}>Total s.d. Halaman Ini</span>
        <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--c-accent)', whiteSpace: 'nowrap' }}>{formatRupiah(running)}</span>
      </div>
    </div>
  );
}
