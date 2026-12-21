import { NextResponse } from 'next/server';

// Notifikasi dikirim oleh scheduler, bukan lewat endpoint pengiriman bebas.
export async function POST() {
  return NextResponse.json({ ok: false, error: 'Endpoint ini tidak lagi tersedia.' }, { status: 410 });
}
