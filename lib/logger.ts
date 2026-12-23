/**
 * lib/logger.ts
 * Wrapper logging terpusat untuk DHKP Desa Karang Sengon.
 *
 * Aturan:
 * - Tidak pernah log data sensitif warga (NIK, nama, NOP, nomor telepon)
 * - Di production: galat dikirim ke /api/log (terbaca di Vercel → Logs),
 *   dengan angka panjang dan email disamarkan
 * - Di development: log ke console dengan prefix [DHKP]
 *
 * Catatan: Sentry sengaja dihapus dari project ini karena membutuhkan
 * langganan berbayar dan memperlambat build Vercel.
 */

type LogLevel = 'info' | 'warn' | 'error';

function isProd() {
  return process.env.NODE_ENV === 'production';
}

function log(level: LogLevel, message: string, context?: Record<string, unknown>) {
  // Di production: tidak ada output — tidak ada Sentry, tidak ada console
  if (isProd()) return;

  // Development: log ke console dengan prefix
  const prefix = `[DHKP:${level.toUpperCase()}]`;
  if (level === 'error') {
    console.error(prefix, message, context ?? '');
  } else if (level === 'warn') {
    console.warn(prefix, message, context ?? '');
  } else {
    console.info(prefix, message, context ?? '');
  }
}

import { redactText, redactUrl } from './redact';

/** Batas per muat halaman, agar galat berulang tidak membanjiri log */
let remaining = 5;

export function reportError(error: unknown): void {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  if (!isProd()) { log('error', message); return; }
  if (typeof window === 'undefined' || remaining <= 0) return;
  remaining--;
  fetch('/api/log', {
    method: 'POST',
    keepalive: true,
    body: JSON.stringify({ message: redactText(message), path: redactUrl(window.location.pathname) }),
  }).catch(() => {});
}

export const logger = {
  info: (message: string, context?: Record<string, unknown>) =>
    log('info', message, context),
  warn: (message: string, context?: Record<string, unknown>) =>
    log('warn', message, context),
  error: (message: string, context?: Record<string, unknown>) =>
    log('error', message, context),

  /**
   * Log exception — console di dev, dilaporkan ke /api/log di production.
   * JANGAN pass objek yang mengandung data warga di sini.
   */
  exception: (error: unknown) => reportError(error),
};
