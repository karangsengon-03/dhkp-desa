'use client';

import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { zIndex } from '@/tokens';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  hideClose?: boolean;
  footer?: React.ReactNode;
}

const sizeMaxWidth: Record<string, string> = {
  sm:   '384px',
  md:   '480px',
  lg:   '560px',
  xl:   '672px',
  full: '900px',
};

function ModalContent({ open, onClose, title, children, size = 'md', hideClose = false, footer }: ModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    // Lock scroll: tambah overflow:hidden ke html saja — TIDAK position:fixed body
    // agar posisi scroll halaman tidak berubah saat modal dibuka
    const html = document.documentElement;
    const scrollbarWidth = window.innerWidth - html.clientWidth;
    html.style.overflow = 'hidden';
    if (scrollbarWidth > 0) html.style.paddingRight = `${scrollbarWidth}px`;
    return () => {
      html.style.overflow = '';
      html.style.paddingRight = '';
    };
  }, [open]);

  function handleOverlayClick(e: React.MouseEvent) {
    if (e.target === overlayRef.current) onClose();
  }

  if (!open) return null;

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      style={{
        // Portal ke body — zIndex.popover (60) agar selalu di atas header (sticky:30),
        // sidebar backdrop (overlay:40), sidebar panel (modal:50), dan dropdown (dropdown:20)
        position: 'fixed', inset: 0, zIndex: zIndex.popover,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        background: 'rgba(0,0,0,0.55)',
        backdropFilter: 'blur(2px)',
      }}
    >
      <style>{`
        @keyframes modal-slide-up {
          from { transform: translateY(20px); opacity: 0; }
          to   { transform: translateY(0);    opacity: 1; }
        }
        @media (min-width: 640px) {
          .modal-panel { border-radius: var(--r-lg) !important; margin: 24px; align-self: center; }
        }
      `}</style>

      <div
        className="modal-panel"
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: sizeMaxWidth[size],
          maxHeight: '92dvh',
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--c-surface)',
          borderRadius: 'var(--r-lg) var(--r-lg) 0 0',
          boxShadow: '0 -4px 40px rgba(0,0,0,0.30)',
          animation: 'modal-slide-up 180ms ease-out both',
        }}
      >
        {/* Drag handle */}
        <div style={{
          width: 40, height: 4, borderRadius: 2,
          background: 'var(--c-border-md)',
          margin: '10px auto 0', flexShrink: 0,
        }} />

        {/* Header */}
        {(title || !hideClose) && (
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '12px 20px',
            borderBottom: '1px solid var(--c-border)',
            flexShrink: 0,
          }}>
            {title && (
              <h3 style={{ fontSize: 'var(--t-lg)', fontWeight: 700, color: 'var(--c-t1)' }}>
                {title}
              </h3>
            )}
            {!hideClose && (
              <button
                onClick={onClose}
                aria-label="Tutup"
                style={{
                  width: 44, height: 44, marginRight: -8,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  borderRadius: 8, border: 'none', background: 'transparent',
                  color: 'var(--c-t3)', cursor: 'pointer',
                }}
              >
                <X size={20} />
              </button>
            )}
          </div>
        )}

        {/* Content */}
        <div style={{
          flex: 1, overflowY: 'auto',
          padding: '16px 20px',
          overscrollBehavior: 'contain',
        }}>
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
            padding: '12px 20px',
            borderTop: '1px solid var(--c-border)',
            gap: 8, flexShrink: 0,
          }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function Modal(props: ModalProps) {
  // Render ke document.body via Portal — modal selalu berada di atas semua konten
  // terlepas dari posisi scroll atau z-index parent component
  if (typeof document === 'undefined') return null;
  return createPortal(<ModalContent {...props} />, document.body);
}
