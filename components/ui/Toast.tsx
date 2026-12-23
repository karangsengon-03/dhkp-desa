'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react';
import { ToastMessage, ToastType } from '@/types';

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue>({ showToast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

const icons: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle size={18} />,
  danger:  <XCircle size={18} />,
  warning: <AlertTriangle size={18} />,
  info:    <Info size={18} />,
};

type ColorConfig = { border: string; icon: string };
const colors: Record<ToastType, ColorConfig> = {
  success: { border: 'var(--c-ok)', icon: 'var(--c-ok)' },
  danger:  { border: 'var(--c-err)',  icon: 'var(--c-err)'  },
  warning: { border: 'var(--c-warn)', icon: 'var(--c-warn)' },
  info:    { border: 'var(--c-navy)',    icon: 'var(--c-navy)'    },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts(prev => [...prev, { id, message, type }]);
    // Galat dan peringatan tampil lebih lama; pesan panjang juga
    const base = type === 'danger' || type === 'warning' ? 7000 : 3500;
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, Math.min(base + message.length * 40, 15000));
  }, []);

  const remove = (id: string) => setToasts(prev => prev.filter(t => t.id !== id));

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* Toast container — pojok kanan bawah */}
      <div
        role="status"
        aria-live="polite"
        className="fixed flex flex-col pointer-events-none no-print"
        style={{ bottom: 'var(--s4)', right: 'var(--s4)', gap: 'var(--s2)', minWidth: 240, maxWidth: 360, zIndex: 70 }}  // toast — di atas semua konten termasuk modal (60)
      >
        {toasts.map(toast => {
          const c = colors[toast.type];
          return (
            <div
              key={toast.id}
              className="pointer-events-auto flex items-start animate-toast-in"
              style={{
                gap: 'var(--s3)',
                padding: 'var(--s3) var(--s4)',
                borderRadius: 'var(--r-md)',
                boxShadow: 'var(--sh-md)',
                background: 'var(--c-surface)',
                borderLeft: `3px solid ${c.border}`,
                border: `1px solid var(--c-border)`,
                borderLeftWidth: 3,
                borderLeftColor: c.border,
              }}
            >
              <span style={{ color: c.icon, marginTop: 1, flexShrink: 0 }}>
                {icons[toast.type]}
              </span>
              <span
                className="flex-1"
                style={{ fontSize: 'var(--t-sm)', fontWeight: 500, color: 'var(--c-t1)' }}
              >
                {toast.message}
              </span>
              <button
                onClick={() => remove(toast.id)}
                className="flex-shrink-0 transition-opacity"
                aria-label="Tutup notifikasi"
                style={{ opacity: 0.6, color: 'var(--c-t3)', width: 32, height: 32, margin: '-6px -8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                onMouseOver={e => (e.currentTarget.style.opacity = '1')}
                onMouseOut={e => (e.currentTarget.style.opacity = '0.6')}
              >
                <X size={14} aria-hidden />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
