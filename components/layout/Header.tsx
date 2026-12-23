'use client';

import { Menu, Sun, Moon, Lock, Unlock, LogOut } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createPortal } from 'react-dom';
import { useTheme } from '@/hooks/useTheme';
import { useAuth } from '@/hooks/useAuth';
import { useToggleLock } from '@/hooks/useToggleLock';
import { logout } from '@/lib/auth';
import { ROUTES } from '@/lib/routes';
import { zIndex } from '@/tokens';
import { Logo } from '@/components/ui/Logo';
import { PrimaryNav } from './PrimaryNav';

interface HeaderProps {
  onMenuClick: () => void;
  userName: string;
}

// Dropdown user — render via Portal agar tidak terpotong overflow header
function UserDropdown({
  open,
  anchorRef,
  userName,
  email,
  onClose,
  onLogout,
}: {
  open: boolean;
  anchorRef: React.RefObject<HTMLButtonElement | null>;
  userName: string;
  email: string;
  onClose: () => void;
  onLogout: () => void;
}) {
  const [pos, setPos] = useState({ top: 0, right: 0 });
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && anchorRef.current) {
      const rect = anchorRef.current.getBoundingClientRect();
      setPos({
        top: rect.bottom + 8,
        right: window.innerWidth - rect.right,
      });
    }
  }, [open, anchorRef]);

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      const target = e.target as Node;
      // Tutup hanya jika klik di luar BOTH anchor button DAN panel dropdown
      const insideAnchor = anchorRef.current?.contains(target);
      const insidePanel  = panelRef.current?.contains(target);
      if (!insideAnchor && !insidePanel) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open, anchorRef, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={panelRef}
      style={{
        position: 'fixed',
        top: pos.top,
        right: pos.right,
        zIndex: zIndex.popover,  // popover — di atas sidebar (modal:50) dan header (sticky:30)
        minWidth: 220,
        background: 'var(--c-surface)',
        border: '1px solid var(--c-border)',
        borderRadius: 12,
        boxShadow: '0 8px 32px rgba(0,0,0,0.20)',
        overflow: 'hidden',
        animation: 'dropdown-in 150ms ease-out both',
      }}
    >
      <style>{`
        @keyframes dropdown-in {
          from { opacity: 0; transform: translateY(-6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {/* Info user */}
      <div style={{
        padding: '14px 16px 12px',
        borderBottom: '1px solid var(--c-border)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 36, height: 36, borderRadius: '50%',
            background: 'var(--c-accent)', color: 'var(--c-accent-text)',
            fontSize: 15, fontWeight: 800,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}>
            {userName.charAt(0).toUpperCase()}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--c-t1)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {userName}
            </div>
            <div style={{ fontSize: 12, color: 'var(--c-t3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {email}
            </div>
          </div>
        </div>
      </div>

      {/* Tombol keluar */}
      <button
        onClick={onLogout}
        style={{
          display: 'flex', alignItems: 'center', gap: 10,
          width: '100%', padding: '12px 16px',
          background: 'transparent', border: 'none',
          cursor: 'pointer', textAlign: 'left',
          color: 'var(--c-err)', fontSize: 14, fontWeight: 600,
          transition: 'background 120ms',
        }}
        onMouseEnter={e => (e.currentTarget.style.background = 'var(--c-err-soft)')}
        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
      >
        <LogOut size={16} />
        Keluar
      </button>
    </div>,
    document.body
  );
}

export function Header({ onMenuClick, userName }: HeaderProps) {
  const { theme, toggleTheme } = useTheme();
  const { isLocked, lockedBy, loading: lockLoading, toggleLock } = useToggleLock();
  const { user } = useAuth();
  const router = useRouter();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const avatarRef = useRef<HTMLButtonElement>(null);

  async function handleLogout() {
    setUserMenuOpen(false);
    await logout();
    router.replace(ROUTES.login);
  }

  const initial = userName ? userName.charAt(0).toUpperCase() : 'A';
  const email = user?.email ?? '';

  return (
    <header className="no-print" style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: zIndex.sticky,
      height: 'var(--header-h)',
      background: 'var(--c-bg)',
      borderBottom: '1px solid var(--c-border)',
    }}>
      <style>{`
        .hdr-btn {
          display: flex; align-items: center; justify-content: center;
          background: transparent; border: none; cursor: pointer;
          border-radius: 14px; color: var(--c-t1);
          transition: background 150ms ease;
          flex-shrink: 0;
        }
        .hdr-btn:hover { background: var(--c-brand-soft); }
        @media (max-width: 379px) { .hdr-logo { display: none; } }
      `}</style>

      <div style={{
        display: 'flex', alignItems: 'center', height: '100%',
        maxWidth: 1280, margin: '0 auto', padding: '0 4px', gap: 2,
      }}>
        {/* Menu lengkap */}
        <button className="hdr-btn" onClick={onMenuClick} aria-label="Buka menu navigasi"
          style={{ width: 48, height: 48 }}>
          <Menu size={22} />
        </button>

        {/* Brand */}
        <span className="hdr-logo" style={{ marginRight: 6 }}><Logo size={32} /></span>
        <div style={{ flex: '1 1 0', minWidth: 0, lineHeight: 1.15, overflow: 'hidden' }}>
          <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--c-t1)', whiteSpace: 'nowrap' }}>DHKP</div>
          <div style={{ fontSize: 11, color: 'var(--c-t3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Karang Sengon</div>
        </div>

        <PrimaryNav variant="top" />

        {/* Controls kanan */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 0, flexShrink: 0 }}>

          {/* Lock toggle */}
          <button
            onClick={toggleLock}
            disabled={lockLoading}
            aria-label={isLocked ? `Data dikunci oleh ${lockedBy} — klik untuk buka kunci` : 'Data terbuka — klik untuk kunci'}
            title={isLocked ? `Dikunci oleh ${lockedBy}` : 'Data terbuka — klik untuk kunci'}
            style={{
              display: 'flex', alignItems: 'center', gap: 5, height: 48, padding: '0 9px',
              fontSize: 13, fontWeight: 700, fontFamily: 'inherit', whiteSpace: 'nowrap',
              background: isLocked ? 'var(--c-err-soft)' : 'var(--c-ok-soft)',
              color: isLocked ? 'var(--c-err)' : 'var(--c-ok)',
              border: 'none', borderRadius: 'var(--r-full)',
              opacity: lockLoading ? 0.5 : 1,
              cursor: lockLoading ? 'not-allowed' : 'pointer',
            }}
          >
            {isLocked ? <Lock size={14} /> : <Unlock size={14} />}
            {isLocked ? 'Terkunci' : 'Terbuka'}
          </button>

          {/* Dark/Light toggle */}
          <button className="hdr-btn" onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
            style={{ width: 44, height: 48 }}>
            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          </button>

          {/* Avatar — tampilkan user info + keluar */}
          <button
            ref={avatarRef}
            className="hdr-btn"
            onClick={() => setUserMenuOpen(v => !v)}
            aria-label="Menu pengguna"
            aria-expanded={userMenuOpen}
            title={`${userName} — klik untuk opsi akun`}
            style={{ padding: 0, borderRadius: '50%', width: 48, height: 48 }}
          >
            <div style={{
              width: 36, height: 36, borderRadius: '50%',
              background: 'var(--c-hero)', color: 'var(--c-inv)',
              fontSize: 15, fontWeight: 800,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              userSelect: 'none', pointerEvents: 'none',
            }}>
              {initial}
            </div>
          </button>
        </div>
      </div>

      {/* Dropdown user — via Portal */}
      <UserDropdown
        open={userMenuOpen}
        anchorRef={avatarRef}
        userName={userName}
        email={email}
        onClose={() => setUserMenuOpen(false)}
        onLogout={handleLogout}
      />
    </header>
  );
}
