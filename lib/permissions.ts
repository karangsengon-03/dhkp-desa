/**
 * lib/permissions.ts
 *
 * Role-based access control untuk DHKP Desa Karang Sengon.
 *
 * STATUS: Belum dipakai di runtime — ini adalah scaffolding untuk future expansion.
 * Apps saat ini single-role (semua user yang login adalah admin).
 * Fungsi-fungsi di bawah belum dipanggil dari komponen manapun.
 *
 * Jika suatu saat multi-role diaktifkan:
 * 1. Tambah field `role: RoleDHKP` pada dokumen user di Firestore
 * 2. Kembalikan role dari useAuth() hook
 * 3. Pasang hasMinRole() / canAccess() di AppShell dan komponen yang relevan
 * 4. Update Firestore Security Rules untuk enforce role di server-side
 *
 * Konsisten dengan standar Prompt Desa v4.
 */

/**
 * Role yang tersedia di apps DHKP.
 * Saat ini hanya 'admin' yang aktif — semua user yang login adalah admin.
 * 'operator' dan 'viewer' disiapkan untuk future expansion.
 */
export type RoleDHKP = 'admin' | 'operator' | 'viewer';

/**
 * Hierarki role — semakin tinggi angka, semakin banyak akses.
 */
export const ROLE_HIERARCHY: Record<RoleDHKP, number> = {
  admin:    3,
  operator: 2,
  viewer:   1,
} as const;

/**
 * Cek apakah userRole memiliki akses minimum sesuai minRole.
 *
 * @example
 * hasMinRole('admin', 'operator') // true
 * hasMinRole('viewer', 'admin')   // false
 */
export function hasMinRole(userRole: RoleDHKP, minRole: RoleDHKP): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[minRole];
}

/**
 * Cek apakah userRole ada dalam daftar role yang diizinkan.
 *
 * @example
 * canAccess('admin', ['admin', 'operator']) // true
 * canAccess('viewer', ['admin'])            // false
 */
export function canAccess(userRole: RoleDHKP, allowedRoles: RoleDHKP[]): boolean {
  return allowedRoles.includes(userRole);
}
