import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import * as webpush from 'web-push';
import { getSupabaseAdmin } from '@/lib/supabase/server';
import { GET as getSchedule } from '@/app/api/schedule/route';
import { dueNotifications } from '@/lib/notificationSchedule';

function authorized(request) {
  const secret = process.env.NOTIFICATION_CRON_SECRET;
  const provided = request.headers.get('authorization') || '';
  if (!secret || secret.length < 32) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(provided);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function POST(request) {
  if (!authorized(request)) return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ error: 'Database belum dikonfigurasi.' }, { status: 503 });
  const devices = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db.from('notification_devices').select('*').eq('active', true).order('device_id').order('scope').range(offset, offset + 499);
    if (error) return NextResponse.json({ error: 'Gagal memuat perangkat.' }, { status: 503 });
    devices.push(...(data || []));
    if (!data || data.length < 500) break;
  }
  const { data: ramadhan, error: settingsError } = await db.from('app_settings').select('value').eq('key', 'ramadhan').maybeSingle();
  if (settingsError) return NextResponse.json({ error: 'Gagal memuat pengaturan Ramadan.' }, { status: 503 });
  const pushReady = Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT);
  if (pushReady) webpush.setVapidDetails(process.env.VAPID_SUBJECT, process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const schedules = new Map();
  const failures = [];
  let sent = 0;

  async function deliver(destination, eventKey, send) {
    const { data: claimed, error: claimError } = await db.rpc('claim_notification_delivery', { p_destination: destination, p_event_key: eventKey });
    if (claimError) throw claimError;
    if (!claimed) return;
    try {
      await send();
      const { error: updateError } = await db.from('notification_deliveries').update({ status: 'sent', updated_at: new Date().toISOString() }).eq('destination', destination).eq('event_key', eventKey);
      if (updateError) throw updateError;
      sent++;
    } catch (error) {
      await db.from('notification_deliveries').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('destination', destination).eq('event_key', eventKey);
      throw error;
    }
  }

  for (const device of devices) {
    try {
      if (!device.telegram_chat_id && !device.push_subscription) continue;
      if (!schedules.has(device.city)) {
        const response = await getSchedule(new Request(`http://internal/api/schedule?city=${encodeURIComponent(device.city)}`));
        if (!response.ok) throw new Error(`Jadwal ${device.city} tidak tersedia`);
        schedules.set(device.city, await response.json());
      }
      const schedule = schedules.get(device.city);
      for (const event of dueNotifications(schedule, device.city, ramadhan?.value)) {
        const { title, message, key: eventKey } = event;
        if (Date.now() >= new Date(event.expiresAt).getTime()) continue;
        const sentAt = new Intl.DateTimeFormat('id-ID', { timeZone: schedule.timeZone, dateStyle: 'long', timeStyle: 'short' }).format(new Date());
        if (device.telegram_chat_id) {
          try {
            if (!token) throw new Error('Token bot Telegram belum dikonfigurasi');
            await deliver(`telegram:${device.telegram_chat_id}`, eventKey, async () => {
              const timeout = Math.max(1, Math.min(10000, new Date(event.expiresAt).getTime() - Date.now()));
              const result = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: device.telegram_chat_id, text: `${title}\n${message}\n\n${sentAt}` }), signal: AbortSignal.timeout(timeout) });
              if (!result.ok || !(await result.json()).ok) throw new Error('Telegram menolak pengiriman');
            });
          } catch (err) { failures.push({ city: device.city, error: err.message }); }
        }
        if (device.push_subscription) {
          try {
            if (!pushReady) throw new Error('Kunci Web Push belum dikonfigurasi');
            await deliver(`push:${device.device_id}:${device.scope}`, eventKey, () => webpush.sendNotification(device.push_subscription, JSON.stringify({ title, body: message, tag: eventKey }), { TTL: Math.max(0, Math.floor((new Date(event.expiresAt).getTime() - Date.now()) / 1000)), timeout: Math.max(1, Math.min(10000, new Date(event.expiresAt).getTime() - Date.now())) }));
          } catch (err) {
            if ([404, 410].includes(err.statusCode)) await db.from('notification_devices').update({ push_subscription: null }).eq('device_id', device.device_id).eq('scope', device.scope);
            failures.push({ city: device.city, error: err.message });
          }
        }
      }
    } catch (err) { failures.push({ city: device.city, error: err.message }); }
  }
  if (failures.length) console.error('Sebagian notifikasi gagal:', failures);
  return NextResponse.json({ ok: failures.length === 0, sent, failures: failures.length }, { status: failures.length ? 503 : 200 });
}
