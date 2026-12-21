import { NextResponse } from 'next/server';
import { saveTelegramLink } from '@/lib/telegramLinkStore';

export async function POST(request) {
  try {
    const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    if (!token || !secret) return NextResponse.json({ ok: false }, { status: 503 });
    if (request.headers.get('x-telegram-bot-api-secret-token') !== secret) return NextResponse.json({ ok: false }, { status: 401 });

    const update = await request.json();
    const msg = update?.message || update?.channel_post;
    const text = msg?.text?.trim();

    if (!text || !/^\/start(?:@\w+)?(?:\s|$)/.test(text) || msg?.chat?.type !== 'private') {
      return NextResponse.json({ ok: true }, { status: 200 });
    }

    const [, code] = text.split(/\s+/, 2);
    const chatId = msg?.chat?.id;
    const username = msg?.from?.username || msg?.chat?.username || '';

    const linked = code && chatId ? await saveTelegramLink(code, { chatId, username }) : false;

    if (chatId) {
      await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: linked ? `🤝Sambungan Telah Terjalin
                Dengan izin Allah, koneksi awal sudah berhasil diterima.
                Silakan kembali ke aplikasi Ruang Taqwa, lalu pilih "Cek Status" untuk menyelesaikan koneksi.` : 'Kode koneksi belum diterima atau sudah kedaluwarsa. Kembali ke Ruang Taqwa dan kirim perintah koneksi yang ditampilkan.',
        }),
        cache: 'no-store',
      });
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    console.error('Telegram webhook gagal:', error.message);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

