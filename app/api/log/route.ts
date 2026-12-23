/**
 * app/api/log/route.ts
 * Menerima laporan galat dari peramban dan menuliskannya ke log fungsi Vercel
 * (dashboard Vercel → Logs). Tidak menyimpan apa pun.
 */

import { NextRequest, NextResponse } from 'next/server';
import { redactText, redactUrl } from '@/lib/redact';

export async function POST(request: NextRequest) {
  // Hanya dari aplikasi sendiri, dan isinya kecil
  if (request.headers.get('sec-fetch-site') !== 'same-origin') {
    return new NextResponse(null, { status: 403 });
  }
  const text = await request.text();
  if (text.length > 2000) return new NextResponse(null, { status: 413 });
  try {
    const { message, path } = JSON.parse(text) as { message?: unknown; path?: unknown };
    console.error('[DHKP:client]', redactUrl(String(path ?? '')), redactText(String(message ?? '')));
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  return new NextResponse(null, { status: 204 });
}
