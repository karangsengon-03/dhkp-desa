'use client';

import React from 'react';
import { Check } from 'lucide-react';

interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  /** Nama untuk pembaca layar bila tidak ada label yang tampak */
  ariaLabel?: string;
  /** Untuk state "sebagian terpilih" (indeterminate) — dipakai checkbox "pilih semua" */
  indeterminate?: boolean;
}

export function Checkbox({ checked, onChange, disabled = false, label, ariaLabel, indeterminate = false }: CheckboxProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (inputRef.current) inputRef.current.indeterminate = indeterminate;
  }, [indeterminate]);

  const active = checked || indeterminate;

  return (
    <label
      className="flex items-center gap-2"
      style={{ cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.45 : 1 }}
    >
      {/* Touch target wrapper — min 48×48px, konsisten dengan Toggle.tsx */}
      <div className="relative flex items-center justify-center" style={{ width: 'var(--touch)', height: 'var(--touch)' }}>
        <input
          ref={inputRef}
          type="checkbox"
          aria-label={ariaLabel}
          className="sr-only"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        {/* Kotak visual */}
        <div
          style={{
            width: 22,
            height: 22,
            borderRadius: 5,
            border: `2px solid ${active ? 'var(--c-brand-mid)' : 'var(--c-border-md)'}`,
            background: active ? 'var(--c-brand-mid)' : 'var(--c-surface)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'background-color 150ms ease, border-color 150ms ease',
            flexShrink: 0,
          }}
        >
          {checked && !indeterminate && <Check size={14} color="var(--c-inv)" strokeWidth={3} />}
          {indeterminate && (
            <div style={{ width: 10, height: 2, borderRadius: 1, background: 'var(--c-inv)' }} />
          )}
        </div>
      </div>
      {label && (
        <span style={{ fontSize: 'var(--t-base)', fontWeight: 500, color: 'var(--c-t2)' }}>
          {label}
        </span>
      )}
    </label>
  );
}
