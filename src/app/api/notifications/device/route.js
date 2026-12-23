import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { getCurrentUser, getSupabaseAdmin } from '@/lib/supabase/server';
import { getTelegramLink, validTelegramCode } from '@/lib/telegramLinkStore';

export async function POST(request) {
  try {
    const db = getSupabaseAdmin();
    if (!db) return NextResponse.json({ error: 'Database server belum dikonfigurasi.' }, { status: 503 });
    const [{ user }, body] = await Promise.all([
      getCurrentUser({ includeProfile: false }),
      request.json(),
    ]);
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    if (!city || city.length > 100) return NextResponse.json({ error: 'Kota tidak valid.' }, { status: 400 });
    const cookie = request.cookies.get('rt_notify_device')?.value;
    if (!cookie && !body.telegramCode && !body.pushSubscription) return NextResponse.json({ ok: true, pushEnabled: false, telegramEnabled: false });
    const deviceId = /^[0-9a-f-]{36}$/i.test(cookie || '') ? cookie : randomUUID();
    const scope = user ? `user:${user.id}` : 'guest';
    const { data: current, error: readError } = await db.from('notification_devices').select('*').eq('device_id', deviceId).eq('scope', scope).maybeSingle();
    if (readError) throw readError;
    let chatId = current?.telegram_chat_id || null;
    if (body.telegramCode) {
      if (!validTelegramCode(body.telegramCode)) return NextResponse.json({ error: 'Kode Telegram tidak valid.' }, { status: 400 });
      const link = await getTelegramLink(body.telegramCode);
      if (!link?.chat_id) return NextResponse.json({ error: 'Koneksi Telegram belum terverifikasi.' }, { status: 400 });
      chatId = link.chat_id;
    }
    if (body.disconnectTelegram) chatId = null;
    let pushSubscription = current?.push_subscription || null;
    if (body.pushSubscription) {
      const subscription = body.pushSubscription;
      const endpoint = new URL(subscription.endpoint);
      const allowed = ['fcm.googleapis.com', 'push.services.mozilla.com', 'updates.push.services.mozilla.com', 'push.apple.com', 'notify.windows.com'];
      if (endpoint.protocol !== 'https:' || !allowed.some((host) => endpoint.hostname === host || endpoint.hostname.endsWith(`.${host}`)) || !subscription.keys?.p256dh || !subscription.keys?.auth) return NextResponse.json({ error: 'Langganan notifikasi tidak valid.' }, { status: 400 });
      pushSubscription = subscription;
    }
    if (body.disconnectPush) pushSubscription = null;
    const { error: deactivateError } = await db.from('notification_devices').update({ active: false }).eq('device_id', deviceId).neq('scope', scope);
    if (deactivateError) throw deactivateError;
    const { error } = await db.from('notification_devices').upsert({ device_id: deviceId, scope, user_id: user?.id || null, city, active: true, telegram_chat_id: chatId, push_subscription: pushSubscription, updated_at: new Date().toISOString() }, { onConflict: 'device_id,scope' });
    if (error) throw error;
    const response = NextResponse.json({ ok: true, pushEnabled: Boolean(pushSubscription), telegramEnabled: Boolean(chatId) });
    response.cookies.set('rt_notify_device', deviceId, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 31536000 });
    return response;
  } catch (error) {
    console.error('Gagal mendaftarkan notifikasi:', error.message);
    return NextResponse.json({ error: 'Pengaturan notifikasi belum tersimpan. Coba lagi.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const { user } = await getCurrentUser({ includeProfile: false });
    if (user) return NextResponse.json({ error: 'Reset hanya tersedia untuk tamu.' }, { status: 403 });
    const deviceId = request.cookies.get('rt_notify_device')?.value;
    if (deviceId) {
      const db = getSupabaseAdmin();
      if (!db) return NextResponse.json({ error: 'Database server belum dikonfigurasi.' }, { status: 503 });
      const { error } = await db.from('notification_devices').delete().eq('device_id', deviceId).eq('scope', 'guest');
      if (error) throw error;
    }
    const response = NextResponse.json({ ok: true });
    response.cookies.set('rt_notify_device', '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 0 });
    return response;
  } catch (error) {
    console.error('Gagal menghapus pendaftaran notifikasi:', error.message);
    return NextResponse.json({ error: 'Notifikasi tamu belum dapat dihapus. Coba lagi.' }, { status: 500 });
  }
}
