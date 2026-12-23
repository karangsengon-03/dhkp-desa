'use client';

import { useCallback } from 'react';
import { updateRecord } from '@/lib/firestore';
import { savedMessage } from '@/lib/write';
import { todayISO } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';
import { DHKPRecord } from '@/types';

/** Ubah status lunas satu data; membatalkan lunas selalu minta konfirmasi */
export function useToggleLunas(tahun: number) {
  const { showToast } = useToast();
  return useCallback(async (record: DHKPRecord, checked: boolean) => {
    if (!checked && !window.confirm(`Tandai ${record.namaWajibPajak} BELUM lunas? Tanggal bayar akan dihapus.`)) return;
    try {
      const status = await updateRecord(tahun, record, {
        statusLunas: checked,
        tanggalBayar: checked ? todayISO() : '',
      });
      showToast(savedMessage(status, `${record.namaWajibPajak} ditandai ${checked ? 'lunas' : 'belum lunas'}`), 'success');
    } catch {
      showToast('Gagal memperbarui status', 'danger');
    }
  }, [tahun, showToast]);
}
