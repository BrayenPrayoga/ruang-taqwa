import { NextResponse } from 'next/server';
import { getCurrentUser, getSupabaseAdmin } from '@/lib/supabase/server';

export async function POST(request) {
  try {
    if (request.headers.get('sec-fetch-site') === 'cross-site') {
      return NextResponse.json({ ok: false, error: 'Permintaan tidak diizinkan.' }, { status: 403 });
    }
    const deviceId = request.cookies.get('rt_notify_device')?.value;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(deviceId || '')) {
      return NextResponse.json({ ok: false, error: 'Hubungkan kembali Telegram pada perangkat ini.' }, { status: 401 });
    }
    const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
    const db = getSupabaseAdmin();
    if (!token || !db) return NextResponse.json({ ok: false, error: 'Layanan Telegram belum dikonfigurasi.' }, { status: 503 });

    const { user } = await getCurrentUser();
    const scope = user ? `user:${user.id}` : 'guest';
    const { data: device, error } = await db.from('notification_devices').select('telegram_chat_id').eq('device_id', deviceId).eq('scope', scope).eq('active', true).maybeSingle();
    if (error) throw error;
    if (!device?.telegram_chat_id) return NextResponse.json({ ok: false, error: 'Telegram belum tersambung pada perangkat ini. Hubungkan kembali Telegram.' }, { status: 404 });

    // Klaim secara atomik di database agar batas berlaku pada semua instance server.
    const { data: allowed, error: limitError } = await db.rpc('claim_telegram_test', { p_chat_id: device.telegram_chat_id });
    if (limitError) {
      console.error('Gagal memeriksa batas pesan tes Telegram:', limitError.message);
      return NextResponse.json({ ok: false, error: 'Pesan tes belum siap. Pastikan migration Telegram terbaru sudah dijalankan.' }, { status: 503 });
    }
    if (!allowed) return NextResponse.json({ ok: false, error: 'Pesan tes baru dapat dikirim lagi setelah satu menit.' }, { status: 429 });

    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: device.telegram_chat_id, text: '🌙 Ruang Taqwa terhubung!\nNotifikasi Telegram siap dikirim ke akun ini.' }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) return NextResponse.json({ ok: false, error: 'Pesan tes belum terkirim. Periksa koneksi bot Telegram.' }, { status: 502 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Gagal mengirim pesan tes Telegram:', error.name);
    return NextResponse.json({ ok: false, error: 'Pesan tes belum terkirim. Coba lagi nanti.' }, { status: 500 });
  }
}
