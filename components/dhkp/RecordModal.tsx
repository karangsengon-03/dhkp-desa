'use client';

import { useState } from 'react';
import { Save, X } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { DHKPRecord } from '@/types';
import { recordFormSchema, RecordFormData } from '@/types/dhkp.schema';
import { RecordFormFields } from '@/components/dhkp/RecordFormFields';
import { addRecord, updateRecord } from '@/lib/firestore';
import { savedMessage } from '@/lib/write';
import { formatAngka, parseAngka } from '@/lib/parse';
import { todayISO } from '@/lib/format';
import type { RecordData } from '@/lib/record';
import { useToast } from '@/components/ui/Toast';

const EMPTY_FORM: RecordFormData = {
  nomor: '',
  nop: '',
  nomorInduk: '',
  namaWajibPajak: '',
  alamatObjekPajak: '',
  pajakTerhutang: '',
  perubahanPajak: '0',
  statusLunas: false,
  tanggalBayar: '',
  luasTanah: '',
  luasBangunan: '',
  dikelolaOleh: '',
};

function keForm(r: DHKPRecord): RecordFormData {
  return {
    nomor: String(r.nomor),
    nop: r.nop,
    nomorInduk: r.nomorInduk,
    namaWajibPajak: r.namaWajibPajak,
    alamatObjekPajak: r.alamatObjekPajak,
    pajakTerhutang: formatAngka(r.pajakTerhutang),
    perubahanPajak: formatAngka(r.perubahanPajak),
    statusLunas: r.statusLunas,
    tanggalBayar: r.tanggalBayar,
    luasTanah: formatAngka(r.luasTanah),
    luasBangunan: formatAngka(r.luasBangunan),
    dikelolaOleh: r.dikelolaOleh,
  };
}

function nilai(v: string): number {
  const p = parseAngka(v);
  return p.kind === 'ok' ? p.value : 0;
}

interface RecordModalProps {
  open: boolean;
  tahun: number;
  editRecord: DHKPRecord | null;
  /** Semua data tahun aktif — untuk nomor urut dan cek NOP ganda */
  records: DHKPRecord[];
  onClose: () => void;
}

export function RecordModal({ open, tahun, editRecord, records, onClose }: RecordModalProps) {
  const { showToast } = useToast();
  const [form, setForm] = useState<RecordFormData>(EMPTY_FORM);
  const [autoNomor, setAutoNomor] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof RecordFormData, string>>>({});
  const [loading, setLoading] = useState(false);
  // Lacak `open` yang sudah "ditangani" render form saat ini. Saat modal
  // baru saja berpindah dari tertutup ke terbuka, form di-reset di dalam
  // render body (bukan useEffect) — pola resmi React untuk "menyesuaikan
  // state saat prop berubah": https://react.dev/learn/you-might-not-need-an-effect
  const [openHandledFor, setOpenHandledFor] = useState(false);

  const isEdit = editRecord !== null;
  const nextNomor = records.reduce((max, r) => Math.max(max, r.nomor || 0), 0) + 1;

  if (open && !openHandledFor) {
    setOpenHandledFor(true);
    if (editRecord) {
      setForm(keForm(editRecord));
      setAutoNomor('');
    } else {
      setForm({ ...EMPTY_FORM, nomor: String(nextNomor) });
      setAutoNomor(String(nextNomor));
    }
    setErrors({});
  } else if (!open && openHandledFor) {
    // Reset flag saat modal ditutup, agar buka berikutnya di-treat sebagai
    // transisi baru dan form ter-reset lagi.
    setOpenHandledFor(false);
  }

  function handleChange(field: keyof RecordFormData, value: string | boolean) {
    setForm((f) => {
      const next = { ...f, [field]: value };
      // Menandai lunas otomatis mengisi tanggal bayar; membatalkannya mengosongkan
      if (field === 'statusLunas') next.tanggalBayar = value ? f.tanggalBayar || todayISO() : '';
      return next;
    });
    setErrors((e) => ({ ...e, [field]: undefined }));
  }

  async function handleSubmit() {
    const result = recordFormSchema.safeParse(form);
    if (!result.success) {
      const fieldErrors: Partial<Record<keyof RecordFormData, string>> = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof RecordFormData;
        if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      showToast('Periksa isian yang ditandai merah', 'warning');
      return;
    }

    const data = result.data;
    const others = records.filter((r) => r.id !== editRecord?.id);
    // Nomor otomatis dihitung ulang saat simpan, kalau-kalau petugas lain baru menambah data
    const nomor = !isEdit && data.nomor === autoNomor ? nextNomor : nilai(data.nomor) || nextNomor;

    const duplikat: Partial<Record<keyof RecordFormData, string>> = {};
    const samaNop = others.find((r) => r.nop.trim() === data.nop);
    if (samaNop && data.nop !== editRecord?.nop.trim()) {
      duplikat.nop = `NOP ini sudah dipakai No. ${samaNop.nomor} (${samaNop.namaWajibPajak})`;
    }
    const samaNomor = others.find((r) => r.nomor === nomor);
    if (samaNomor && nomor !== editRecord?.nomor) {
      duplikat.nomor = `Nomor ${nomor} sudah dipakai ${samaNomor.namaWajibPajak}`;
    }
    if (duplikat.nop || duplikat.nomor) {
      setErrors(duplikat);
      showToast(duplikat.nop ?? duplikat.nomor!, 'warning');
      return;
    }

    const payload: RecordData = {
      nomor,
      nop: data.nop,
      nomorInduk: data.nomorInduk,
      namaWajibPajak: data.namaWajibPajak,
      alamatObjekPajak: data.alamatObjekPajak,
      pajakTerhutang: nilai(data.pajakTerhutang),
      perubahanPajak: nilai(data.perubahanPajak),
      statusLunas: data.statusLunas,
      tanggalBayar: data.tanggalBayar,
      luasTanah: nilai(data.luasTanah),
      luasBangunan: nilai(data.luasBangunan),
      dikelolaOleh: data.dikelolaOleh,
    };

    setLoading(true);
    try {
      const status = editRecord
        ? await updateRecord(tahun, editRecord, payload)
        : await addRecord(tahun, payload);
      showToast(
        savedMessage(status, editRecord ? 'Data berhasil diperbarui' : 'Data berhasil ditambahkan'),
        'success',
      );
      onClose();
    } catch {
      showToast('Gagal menyimpan. Periksa apakah data sedang dikunci, lalu coba lagi.', 'danger');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit — ${editRecord?.namaWajibPajak}` : 'Tambah Data Baru'}
      size="xl"
    >
      <RecordFormFields form={form} errors={errors} onChange={handleChange} />

      {/* Actions */}
      <div
        className="flex gap-3 mt-5 pt-4 border-t"
        style={{ borderColor: 'var(--c-border)' }}
      >
        <Button variant="ghost" onClick={onClose} disabled={loading} className="flex-1">
          <X size={15} /> Batal
        </Button>
        <Button variant="primary" onClick={handleSubmit} loading={loading} className="flex-1">
          <Save size={15} /> {isEdit ? 'Simpan Perubahan' : 'Tambah Data'}
        </Button>
      </div>
    </Modal>
  );
}
