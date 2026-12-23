'use client';

/**
 * Vercel Analytics & Speed Insights (dengan URL disamarkan) dan pelaporan galat
 * produksi ke log fungsi Vercel.
 */

import { useEffect } from 'react';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { redactUrl } from '@/lib/redact';
import { reportError } from '@/lib/logger';

export function Telemetry() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => reportError(e.error ?? e.message);
    const onRejection = (e: PromiseRejectionEvent) => reportError(e.reason);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  return (
    <>
      <Analytics beforeSend={(event) => ({ ...event, url: redactUrl(event.url) })} />
      <SpeedInsights beforeSend={(data) => ({ ...data, url: redactUrl(data.url) })} />
    </>
  );
}
