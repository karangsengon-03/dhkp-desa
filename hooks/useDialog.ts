'use client';

/**
 * Perilaku dialog yang bisa diakses: fokus masuk ke dialog, Tab berputar di
 * dalamnya, Escape menutup, gulir halaman dikunci, fokus kembali saat ditutup.
 */

import { useEffect, useRef, RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="file"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useDialog(ref: RefObject<HTMLElement | null>, onClose: () => void, open = true) {
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });

  useEffect(() => {
    const node = ref.current;
    if (!open || !node) return;
    const previous = document.activeElement as HTMLElement | null;
    if (!node.contains(document.activeElement)) node.focus();

    function onKey(e: KeyboardEvent) {
      // Hanya dialog teratas yang menanggapi
      const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      if (!node || dialogs[dialogs.length - 1] !== node) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === node)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (active === last || !node.contains(active))) { e.preventDefault(); first.focus(); }
    }

    document.addEventListener('keydown', onKey);
    const html = document.documentElement;
    const overflow = html.style.overflow;
    html.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      html.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open, ref]);
}
