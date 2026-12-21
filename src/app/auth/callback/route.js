import { NextResponse } from 'next/server';
import { getSupabaseServer } from '@/lib/supabase/server';
import { safeRedirectPath } from '@/lib/safeRedirect';

export async function GET(request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const next = safeRedirectPath(url.searchParams.get('next'));
  const supabase = await getSupabaseServer();
  if (code && supabase) await supabase.auth.exchangeCodeForSession(code);
  // Lokasi relatif mengikuti domain yang dibuka pengguna, bukan host internal Docker.
  return new NextResponse(null, { status: 303, headers: { Location: next } });
}
