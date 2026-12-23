'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, ClipboardList, CheckSquare, History,
  FileSpreadsheet, Settings, X, Lock, Unlock, LogOut,
  Map, Scroll,
} from 'lucide-react';
import { useRef } from 'react';
import { useGlobalLock } from '@/hooks/useGlobalLock';
import { useDialog } from '@/hooks/useDialog';
import { logout } from '@/lib/auth';
import { ROUTES } from '@/lib/routes';
import { Logo } from '@/components/ui/Logo';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  userName: string;
}

const NAV = [
  { href: ROUTES.dashboard,    label: 'Beranda',            icon: LayoutDashboard },
  { href: ROUTES.data,         label: 'Data DHKP',           icon: ClipboardList   },
  { href: ROUTES.rekap,        label: 'Rekap Lunas',         icon: CheckSquare     },
  { href: ROUTES.riwayat,      label: 'Riwayat Perubahan',   icon: History         },
  { href: ROUTES.petaBlok,     label: 'Peta Blok',           icon: Map             },
  { href: ROUTES.histori,      label: 'Histori Tanah',       icon: Scroll          },
  { href: ROUTES.exportImport, label: 'Ekspor / Impor',      icon: FileSpreadsheet },
  { href: ROUTES.pengaturan,   label: 'Pengaturan',          icon: Settings        },
];

const S = {
  bg:        'var(--c-hero)',
  border:    'rgba(255,255,255,0.10)',
  text:      'var(--c-inv)',
  textSub:   'rgba(255,255,255,0.60)',
  textFaint: 'rgba(255,255,255,0.40)',
  active:    'rgba(255,255,255,0.16)',
  gold:      'var(--c-accent)',
  danger:    'rgba(252,165,165,1)',   // teks merah muda di atas bg navy gelap
  logout:    'rgba(255,190,190,0.85)',
};

export function Sidebar({ open, onClose, userName }: SidebarProps) {
  const pathname = usePathname();
  const router   = useRouter();
  const lock     = useGlobalLock();
  const panelRef = useRef<HTMLElement>(null);
  useDialog(panelRef, onClose, open);

  async function handleLogout() {
    onClose();
    await logout();
    router.replace(ROUTES.login);
  }

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0, zIndex: 40,  // overlay — di atas header (30)
          background: 'rgba(0,0,0,0.50)',
          opacity: open ? 1 : 0,
          pointerEvents: open ? 'auto' : 'none',
          transition: 'opacity 200ms ease',
        }}
      />

      {/* Panel */}
      <aside
        ref={panelRef}
        role={open ? 'dialog' : undefined}
        aria-modal={open ? true : undefined}
        aria-label="Menu navigasi"
        tabIndex={-1}
        inert={!open}
        style={{
        position: 'fixed', top: 0, left: 0, zIndex: 50,  // modal — di atas backdrop (40)
        height: '100%', width: 280,
        display: 'flex', flexDirection: 'column',
        background: S.bg,
        boxShadow: open ? '4px 0 24px rgba(0,0,0,0.40)' : 'none',
        transform: open ? 'translateX(0)' : 'translateX(-100%)',
        transition: open ? 'transform 200ms ease-out' : 'transform 180ms ease-in',
      }}>

        {/* Header sidebar */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '16px 16px 16px 20px',
          borderBottom: `1px solid ${S.border}`,
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Logo size={42} ring />
            <div>
              <div style={{ fontSize: 20, fontWeight: 800, color: S.text, lineHeight: 1.2 }}>DHKP</div>
              <div style={{ fontSize: 12, color: S.textSub, marginTop: 2 }}>Desa Karang Sengon</div>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup menu"
            style={{
              width: 'var(--touch)', height: 'var(--touch)', borderRadius: 8,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'rgba(255,255,255,0.08)',
              border: `1px solid ${S.border}`,
              color: S.text, cursor: 'pointer', flexShrink: 0,
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, overflowY: 'auto', padding: '10px 12px' }}>
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(href + '/');
            return (
              <Link key={href} href={href} onClick={onClose} style={{
                display: 'flex', alignItems: 'center', gap: 14,
                height: 52, padding: '0 16px',
                borderRadius: 8, marginBottom: 2,
                textDecoration: 'none',
                fontSize: 15, fontWeight: active ? 700 : 500,
                color: active ? S.text : S.textSub,
                background: active ? S.active : 'transparent',
                borderLeft: `3px solid ${active ? S.gold : 'transparent'}`,
                transition: 'all 120ms ease',
              }}>
                <Icon size={18} color={active ? S.gold : 'currentColor'} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Lock status */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '10px 20px',
          borderTop: `1px solid ${S.border}`,
          flexShrink: 0,
        }}>
          {lock.isLocked
            ? <><Lock size={13} color={S.danger} /><span style={{ fontSize: 12, color: S.danger }}>Terkunci · {lock.lockedBy}</span></>
            : <><Unlock size={13} color={S.textSub} /><span style={{ fontSize: 12, color: S.textSub }}>Data terbuka</span></>
          }
        </div>

        {/* Tombol Keluar */}
        <div style={{ padding: '8px 12px 20px', flexShrink: 0, borderTop: `1px solid ${S.border}` }}>
          <button
            onClick={handleLogout}
            style={{
              display: 'flex', alignItems: 'center', gap: 14,
              width: '100%', height: 52, padding: '0 16px',
              borderRadius: 8, border: 'none',
              background: 'rgba(255,80,80,0.10)', cursor: 'pointer',
              fontSize: 15, fontWeight: 600, color: S.logout,
              textAlign: 'left',
            }}
          >
            <LogOut size={18} />
            <span>Keluar</span>
          </button>
        </div>
      </aside>
    </>
  );
}
