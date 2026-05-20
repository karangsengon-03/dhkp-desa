/**
 * vitest.setup.ts
 * Setup global untuk semua unit test DHKP Desa Karang Sengon.
 *
 * Mock yang diperlukan agar test tidak error saat import komponen:
 * - next/navigation: useRouter, usePathname, useSearchParams
 * - firebase: auth, db (tidak butuh credentials di test)
 * - lib/logger: suppress log output di test
 * - localStorage/sessionStorage: jsdom sudah menyediakan ini
 */

import '@testing-library/jest-dom/vitest';
import { vi, beforeEach, afterEach } from 'vitest';

// ── Mock Next.js navigation ──────────────────────────────────────────────
vi.mock('next/navigation', () => ({
  useRouter:       () => ({
    push:    vi.fn(),
    replace: vi.fn(),
    back:    vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    prefetch:vi.fn(),
  }),
  usePathname:     () => '/',
  useSearchParams: () => new URLSearchParams(),
  useParams:       () => ({}),
}));

// ── Mock Next.js image ──────────────────────────────────────────────────
vi.mock('next/image', () => ({
  default: ({ src, alt, ...props }: { src: string; alt: string; [key: string]: unknown }) => {
    const React = require('react'); // reason: dynamic require di mock factory — tidak ada ESM import di vi.mock
    return React.createElement('img', { src, alt, ...props });
  },
}));

// ── Mock Firebase client SDK ─────────────────────────────────────────────
// Menghindari error "Cannot find module 'firebase/app'" dan network calls di test
vi.mock('@/lib/firebase', () => ({
  auth: {
    currentUser: null,
    onAuthStateChanged: vi.fn(() => vi.fn()), // returns unsubscribe fn
  },
  db:      {},
  storage: {},
  rtdb:    {},
}));

vi.mock('@/lib/auth', () => ({
  loginWithEmail:   vi.fn(),
  logout:           vi.fn(),
  changePassword:   vi.fn(),
  getSavedCredentials: vi.fn(() => null),
  getSavedUser:     vi.fn(() => null),
  saveCredentials:  vi.fn(),
  saveUser:         vi.fn(),
  clearSavedUser:   vi.fn(),
}));

// ── Mock lib/logger — suppress output di test ────────────────────────────
vi.mock('@/lib/logger', () => ({
  logger: {
    info:      vi.fn(),
    warn:      vi.fn(),
    error:     vi.fn(),
    exception: vi.fn(),
  },
}));

// ── Mock lib/firestore ───────────────────────────────────────────────────
vi.mock('@/lib/firestore', () => ({
  getDHKP:       vi.fn(() => Promise.resolve([])),
  getAppInfo:    vi.fn(() => Promise.resolve(null)),
  setGlobalLock: vi.fn(() => Promise.resolve()),
  getChangelog:  vi.fn(() => Promise.resolve([])),
}));

// ── Suppress console.error untuk prop type warnings di test ──────────────
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});
