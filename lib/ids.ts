/**
 * ID dokumen histori berasal dari NOP. Karakter "/" tidak boleh ada di ID
 * Firestore, jadi di-encode. NOP tanpa "/" atau "%" tidak berubah.
 */
export function historiDocId(nop: string): string {
  return nop.replace(/%/g, '%25').replace(/\//g, '%2F');
}
