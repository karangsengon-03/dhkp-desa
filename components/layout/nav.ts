import { House, ClipboardList, Map, ChartPie } from 'lucide-react';
import { ROUTES } from '@/lib/routes';

/** Empat tujuan utama: bar bawah di ponsel, pil di header pada layar lebar */
export const PRIMARY_NAV = [
  { href: ROUTES.dashboard, label: 'Beranda', icon: House },
  { href: ROUTES.data,      label: 'Data',    icon: ClipboardList },
  { href: ROUTES.petaBlok,  label: 'Peta',    icon: Map },
  { href: ROUTES.rekap,     label: 'Rekap',   icon: ChartPie },
];

export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(href + '/');
}
