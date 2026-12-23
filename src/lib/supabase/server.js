import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';

export const isSupabaseConfigured = () =>
  Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

/**
 * Supabase client untuk Server Components, Route Handlers, dan Server Actions.
 * Memakai session user dari cookie (tunduk pada RLS).
 */
export async function getSupabaseServer() {
  if (!isSupabaseConfigured()) return null;
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Dipanggil dari Server Component: abaikan, proxy yang refresh session.
          }
        },
      },
    },
  );
}

/**
 * Supabase client dengan service role: MELEWATI RLS.
 * Hanya untuk operasi server tepercaya (kuota tamu, kelola user, telegram link).
 */
export function getSupabaseAdmin() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

/**
 * Ambil user yang sedang login + profilnya (role) di sisi server.
 * @returns {Promise<{ supabase: any, user: any|null, profile: any|null }>}
 */
export async function getCurrentUser({ includeProfile = true } = {}) {
  const supabase = await getSupabaseServer();
  if (!supabase) return { supabase: null, user: null, profile: null };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null };
  if (!includeProfile) return { supabase, user, profile: null };

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  return { supabase, user, profile };
}

export async function requireSuperadmin() {
  const ctx = await getCurrentUser();
  if (!ctx.user || ctx.profile?.role !== 'superadmin') {
    throw new Error('Akses ditolak: khusus superadmin');
  }
  return ctx;
}
