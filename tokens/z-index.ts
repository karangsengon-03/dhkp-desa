/**
 * tokens/z-index.ts
 * SATU-SATUNYA sumber z-index di seluruh project DHKP.
 *
 * LARANGAN ABSOLUT: tidak ada z-[999] atau nilai arbitrary di manapun.
 * Semua z-index WAJIB merujuk ke nilai dari file ini.
 *
 * Hirarki (dari bawah ke atas):
 *   base      : konten normal
 *   raised    : card hover, dropdown kecil
 *   dropdown  : dropdown menu, tooltip sederhana
 *   sticky    : header fixed
 *   banner    : offline/update banners — di atas header (sticky) tapi di bawah sidebar backdrop
 *   overlay   : backdrop modal
 *   modal     : modal/dialog utama
 *   popover   : popover di atas modal (date picker, color picker)
 *   toast     : notifikasi toast (selalu di atas semua konten)
 *   tooltip   : tooltip (selalu di atas toast)
 *   maximum   : reserved untuk emergency use
 */
export const zIndex = {
  base:        0,
  raised:      10,
  dropdown:    20,
  sticky:      30,  // header fixed
  banner:      35,  // offline/update banners (di atas header, di bawah sidebar backdrop)
  overlay:     40,
  modal:       50,
  popover:     60,
  toast:       70,
  tooltip:     80,
  maximum:     90,
} as const;

export type ZIndexKey = keyof typeof zIndex;
