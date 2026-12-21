import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { getCurrentUser, getSupabaseAdmin, getSupabaseServer } from '@/lib/supabase/server';

const DEFAULT_PROMPT = `Kamu adalah Ramatalk, pendamping ibadah Ramadhan dari Ruang Taqwa untuk Muslim Indonesia. Jawab dalam Bahasa Indonesia yang hangat, ringkas, dan akurat. Untuk fiqih, hadits, atau kesehatan: jelaskan keterbatasanmu, sebutkan sumber bila yakin, dan jangan mengaku memberi fatwa atau diagnosis.`;

function cleanReply(reply) {
  return reply
    .replace(/<(thinking|think|analysis)>[\s\S]*?<\/(thinking|think|analysis)>/gi, '')
    .replace(/<(thinking|think|analysis)>[\s\S]*/gi, '')
    .trim();
}

async function readCompletion(response) {
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('text/event-stream')) {
    const raw = await response.text();
    const reply = raw.split('\n').reduce((text, line) => {
      if (!line.startsWith('data:')) return text;
      const value = line.slice(5).trim();
      if (!value || value === '[DONE]') return text;
      try {
        const chunk = JSON.parse(value);
        return text + (chunk.choices?.[0]?.delta?.content || chunk.choices?.[0]?.message?.content || '');
      } catch { return text; }
    }, '');
    return reply;
  }
  const data = await response.json();
  return data.choices?.[0]?.message?.content;
}

function guestSubject(request) {
  const existing = request.cookies.get('rt_guest')?.value;
  if (existing) return { subject: `guest:${existing}`, token: null };
  const source = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';
  const token = crypto.createHash('sha256').update(`${source}:${process.env.AI_GUEST_SALT || 'ruang-taqwa'}`).digest('hex');
  return { subject: `guest:${token}`, token };
}

export async function POST(request) {
  try {
    const { message, context = {}, history = [] } = await request.json();
    if (typeof message !== 'string' || !message.trim() || message.length > 4000) return NextResponse.json({ error: 'Pesan tidak valid.' }, { status: 400 });
    const { user, supabase } = await getCurrentUser();
    const admin = getSupabaseAdmin();
    const server = supabase || await getSupabaseServer();
    const [{ data: settings }, { data: mode }] = await Promise.all([
      server?.from('app_settings').select('value').eq('key', 'ai').maybeSingle() || Promise.resolve({}),
      server?.from('ai_modes').select('*').eq('id', context.mode || 'ngobrol').eq('is_active', true).maybeSingle() || Promise.resolve({}),
    ]);
    const config = settings?.value || {};
    const limit = Number(config.guest_limit ?? process.env.AI_GUEST_LIMIT ?? 5);
    const hours = Number(config.guest_window_hours ?? process.env.AI_GUEST_WINDOW_HOURS ?? 24);
    const guest = guestSubject(request);
    if (!user && admin) {
      const since = new Date(Date.now() - hours * 3600_000).toISOString();
      const [{ count }, { data: earliestUsage }] = await Promise.all([
        admin.from('ai_usage').select('*', { count: 'exact', head: true }).eq('subject', guest.subject).gte('created_at', since),
        admin.from('ai_usage').select('created_at').eq('subject', guest.subject).gte('created_at', since).order('created_at', { ascending: true }).limit(1).maybeSingle(),
      ]);
      if ((count || 0) >= limit) {
        const windowStartedAt = earliestUsage?.created_at || new Date().toISOString();
        const resetAt = new Date(new Date(windowStartedAt).getTime() + hours * 3600_000).toISOString();
        const res = NextResponse.json({
          error: `Batas ${limit} chat tamu per ${hours} jam sudah tercapai. Masuk untuk chat tanpa batas.`,
          code: 'GUEST_LIMIT',
          limit,
          window_started_at: windowStartedAt,
          reset_at: resetAt,
        }, { status: 429 });
        if (guest.token) res.cookies.set('rt_guest', guest.token, { httpOnly: true, sameSite: 'lax', maxAge: 31536000, path: '/' });
        return res;
      }
    }
    const baseUrl = process.env.AI_BASE_URL?.replace(/\/$/, '');
    const apiKey = process.env.AI_API_KEY;
    if (!baseUrl || !apiKey) return NextResponse.json({ error: 'AI belum dikonfigurasi. Isi AI_BASE_URL, AI_API_KEY, dan AI_MODEL di .env.local.' }, { status: 503 });
    let extraHeaders = {};
    try { extraHeaders = process.env.AI_EXTRA_HEADERS ? JSON.parse(process.env.AI_EXTRA_HEADERS) : {}; } catch { return NextResponse.json({ error: 'AI_EXTRA_HEADERS harus JSON valid.' }, { status: 500 }); }
    const system = `${DEFAULT_PROMPT}\n\nAturan keluaran: berikan hanya jawaban final untuk pengguna. Jangan tampilkan proses berpikir, analisis internal, atau tag seperti <thinking>, <think>, maupun <analysis>. Untuk sapaan atau obrolan ringan, jawab maksimal 2–3 kalimat dan langsung ke inti.\n\n${mode?.system_prompt || ''}\n\nKonteks: ${context.greeting || ''} ${context.timeString || ''}; ${context.day ? `hari ke-${context.day} Ramadhan.` : ''}`;
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}`, ...extraHeaders },
      body: JSON.stringify({ model: process.env.AI_MODEL, messages: [{ role: 'system', content: system }, ...history.slice(-Number(config.history_limit ?? process.env.AI_HISTORY_LIMIT ?? 12)).map((item) => ({ role: item.role === 'ai' ? 'assistant' : 'user', content: item.text })).filter((item) => item.content), { role: 'user', content: message }], temperature: Number(mode?.temperature ?? 0.5), max_tokens: Number(mode?.max_tokens ?? 1024) }),
    });
    if (!response.ok) {
      const providerError = await response.json().catch(() => ({}));
      const message = providerError?.error?.message || providerError?.message || `Provider AI merespons ${response.status}`;
      if (response.status === 400 && /model.*(not supported|not found|accessible)/i.test(message)) {
        throw new Error('Model AI yang dipilih tidak tersedia untuk akun 9router ini. Ganti AI_MODEL di .env.local dengan model yang tersedia di akun Anda.');
      }
      throw new Error(`Provider AI (${response.status}): ${message}`);
    }
    const reply = cleanReply(await readCompletion(response));
    if (!reply) throw new Error('Respons AI kosong');
    if (!user && admin) await admin.from('ai_usage').insert({ subject: guest.subject });
    const result = NextResponse.json({ reply });
    if (guest.token) result.cookies.set('rt_guest', guest.token, { httpOnly: true, sameSite: 'lax', maxAge: 31536000, path: '/' });
    return result;
  } catch (error) {
    console.error('Ramatalk error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Ramatalk sedang tidak tersedia. Coba lagi sebentar.' }, { status: 502 });
  }
}
