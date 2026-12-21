import { NextResponse } from 'next/server';
import { getTelegramLink, validTelegramCode } from '@/lib/telegramLinkStore';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code')?.trim();

    if (!validTelegramCode(code)) {
      return NextResponse.json(
        { ok: false, error: 'Kode koneksi tidak valid.' },
        { status: 400 },
      );
    }

    const linked = await getTelegramLink(code);
    if (linked?.chat_id) {
      return NextResponse.json(
        {
          ok: true,
          chatId: String(linked.chat_id),
          username: linked.username || '',
        },
        { status: 200 },
      );
    }

    return NextResponse.json(
      {
        ok: false,
        error:
          'Belum terhubung atau kode kedaluwarsa. Kirim perintah koneksi di Telegram, lalu cek status lagi.',
      },
      { status: 404 },
    );
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: 'Gagal cek status Telegram. Periksa koneksi database server.' },
      { status: 500 },
    );
  }
}
