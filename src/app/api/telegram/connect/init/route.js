import { NextResponse } from 'next/server';
import { createTelegramLink, validTelegramCode } from '@/lib/telegramLinkStore';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code')?.trim();
    const botUsername = process.env.TELEGRAM_BOT_USERNAME?.trim();
    const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
    const webhookBaseUrl = process.env.APP_BASE_URL?.trim();
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();

    if (!validTelegramCode(code)) {
      return NextResponse.json(
        { ok: false, error: 'Kode koneksi tidak valid.' },
        { status: 400 },
      );
    }

    if (!botUsername) {
      return NextResponse.json(
        {
          ok: false,
          error:
            'TELEGRAM_BOT_USERNAME belum di-set di environment server.',
        },
        { status: 500 },
      );
    }

    if (!token || !webhookBaseUrl || !secret || !/^[A-Za-z0-9_-]{1,256}$/.test(secret)) {
      return NextResponse.json({ ok: false, error: 'Konfigurasi TELEGRAM_BOT_TOKEN, APP_BASE_URL atau TELEGRAM_WEBHOOK_SECRET belum lengkap.' }, { status: 500 });
    }
    if (!webhookBaseUrl.startsWith('https://')) return NextResponse.json({ ok: false, error: 'APP_BASE_URL harus menggunakan HTTPS publik.' }, { status: 500 });
    const connectUrl = `https://t.me/${botUsername}?start=${encodeURIComponent(code)}`;

    const webhookUrl = `${webhookBaseUrl.replace(/\/$/, '')}/api/telegram/webhook`;
    const response = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: webhookUrl, secret_token: secret }),
      cache: 'no-store',
    });
    const result = await response.json();
    if (!response.ok || !result.ok) return NextResponse.json({ ok: false, error: 'Telegram menolak pengaturan webhook. Periksa token bot dan APP_BASE_URL.' }, { status: 502 });

    await createTelegramLink(code);

    return NextResponse.json({ ok: true, connectUrl }, { status: 200 });
  } catch (error) {
    console.error('Gagal memulai koneksi Telegram:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Gagal memulai koneksi Telegram. Periksa konfigurasi server dan database.' },
      { status: 500 },
    );
  }
}
