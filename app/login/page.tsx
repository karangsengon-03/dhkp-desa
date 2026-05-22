'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { loginWithEmail, getSavedCredentials, saveCredentials, logout } from '@/lib/auth';
import { useToast } from '@/components/ui/Toast';
import { ROUTES } from '@/lib/routes';

export default function LoginPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { showToast } = useToast();

  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Track apakah ini sesi baru (baru buka browser/tab) — user harus login ulang secara eksplisit
  const isNewSessionRef = useRef(true);

  // Pre-fill dari localStorage — tapi TIDAK auto-login
  useEffect(() => {
    const saved = getSavedCredentials();
    if (saved?.email) setEmail(saved.email);
    if (saved?.password) setPassword(saved.password);
    if (saved?.email) setRemember(true);
  }, []);

  // Jika Firebase restore sesi dari localStorage (user sudah login sebelumnya),
  // PAKSA logout dulu agar user harus klik Masuk sendiri.
  // Ini mencegah auto-bypass halaman login.
  useEffect(() => {
    if (loading) return;
    if (user && isNewSessionRef.current) {
      isNewSessionRef.current = false;
      // Logout silent di background — tidak show toast, form tetap pre-filled
      logout().catch(() => {});
    }
  }, [user, loading]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !password) {
      showToast('Email dan kata sandi wajib diisi', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      await loginWithEmail(email, password);
      // Simpan kredensial jika centang "ingat"
      if (remember) {
        saveCredentials(email, password, email.split('@')[0]);
      }
      showToast('Berhasil masuk ke sistem', 'success');
      router.replace(ROUTES.dashboard);
    } catch {
      showToast('Email atau kata sandi salah', 'danger');
      setSubmitting(false);
    }
  }

  if (loading) return null;

  return (
    <div style={{
      minHeight: '100dvh',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--c-navy)',
      padding: '24px 16px',
    }}>
      <div style={{ width: '100%', maxWidth: 360 }}>

        {/* Logo & Brand */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <Image
            src="/icons/icon-128.png"
            alt="DHKP"
            width={72} height={72}
            priority
            style={{
              borderRadius: 16, margin: '0 auto 16px', display: 'block',
              boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
            }}
          />
          <h1 style={{ fontSize: 28, fontWeight: 800, color: 'var(--c-inv)', letterSpacing: '-0.5px', marginBottom: 4 }}>
            DHKP
          </h1>
          <p style={{ fontSize: 15, fontWeight: 500, color: 'var(--c-gold)' }}>
            Desa Karang Sengon
          </p>
        </div>

        {/* Card */}
        <div style={{
          background: 'var(--c-surface)', borderRadius: 16,
          padding: '32px 28px',
          boxShadow: '0 24px 64px rgba(0,0,0,0.4)',
        }}>
          <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--c-t1)', textAlign: 'center', marginBottom: 24 }}>
            Masuk ke Sistem
          </p>

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Email */}
            <div>
              <label htmlFor="login-email" style={{ display: 'block', fontSize: 15, fontWeight: 600, color: 'var(--c-t3)', marginBottom: 8 }}>
                Email
              </label>
              <input
                id="login-email"
                type="email"
                placeholder="nama@desa.go.id"
                value={email}
                onChange={e => setEmail(e.target.value)}
                autoComplete="email"
                required
                className="login-input"
              />
            </div>

            {/* Kata Sandi */}
            <div>
              <label htmlFor="login-password" style={{ display: 'block', fontSize: 15, fontWeight: 600, color: 'var(--c-t3)', marginBottom: 8 }}>
                Kata Sandi
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  className="login-input"
                  style={{ paddingRight: 48 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(v => !v)}
                  tabIndex={-1}
                  aria-label={showPass ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  style={{
                    position: 'absolute', right: 0, top: 0,
                    width: 48, height: 48,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: 'transparent', border: 'none',
                    cursor: 'pointer', color: 'var(--c-t3)',
                    borderRadius: '0 8px 8px 0',
                  }}
                >
                  {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Ingat kredensial */}
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', padding: '4px 0' }}>
              <input
                type="checkbox"
                checked={remember}
                onChange={e => setRemember(e.target.checked)}
                style={{ width: 18, height: 18, flexShrink: 0, cursor: 'pointer', accentColor: 'var(--c-navy)' }}
              />
              <span style={{ fontSize: 14, color: 'var(--c-t3)', userSelect: 'none' }}>
                Ingat email &amp; kata sandi
              </span>
            </label>

            {/* Tombol Masuk */}
            <button
              type="submit"
              disabled={submitting}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                gap: 8, width: '100%', height: 52,
                background: submitting ? 'var(--c-navy-mid)' : 'var(--c-navy)',
                color: 'var(--c-inv)', border: 'none',
                borderRadius: 8, fontSize: 16,
                fontWeight: 700, fontFamily: 'inherit',
                cursor: submitting ? 'not-allowed' : 'pointer',
                marginTop: 4,
                transition: 'background 150ms ease',
              }}
            >
              {submitting ? (
                <>
                  <span style={{
                    width: 18, height: 18,
                    border: '2px solid rgba(255,255,255,0.35)',
                    borderTopColor: 'var(--c-inv)',
                    borderRadius: '50%',
                    display: 'inline-block',
                    animation: 'spin 0.7s linear infinite',
                  }} />
                  Masuk...
                </>
              ) : (
                <><LogIn size={18} /> Masuk</>
              )}
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: 20, fontSize: 14, color: 'var(--c-t4)' }}>
            Desa Karang Sengon · PBB-P2
          </p>
        </div>

        <style>{`
          @keyframes spin { to { transform: rotate(360deg); } }
          .login-input {
            display: block; width: 100%; height: 48px;
            padding: 0 14px; font-size: 15px; font-family: inherit;
            color: var(--c-t1); background: var(--c-surface-2);
            border: 1.5px solid var(--c-border); border-radius: 8px;
            box-sizing: border-box;
            transition: border-color 150ms ease, box-shadow 150ms ease;
          }
          .login-input:focus, .login-input:focus-visible {
            outline: 2px solid transparent; outline-offset: 2px;
            border-color: var(--c-navy); background: var(--c-surface);
            box-shadow: 0 0 0 3px var(--c-navy-soft);
          }
        `}</style>
      </div>
    </div>
  );
}
