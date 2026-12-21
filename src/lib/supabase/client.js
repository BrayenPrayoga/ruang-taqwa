'use client';

import { createBrowserClient } from '@supabase/ssr';

let browserClient = null;

export const isSupabaseConfigured = () =>
  Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

/**
 * Supabase client untuk komponen client (singleton).
 * Mengembalikan null jika env belum diisi supaya app tetap jalan dalam mode tamu.
 */
export function getSupabaseBrowser() {
  if (!isSupabaseConfigured()) return null;
  if (!browserClient) {
    browserClient = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    );
  }
  return browserClient;
}
