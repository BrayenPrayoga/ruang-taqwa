import 'server-only';
import { getSupabaseAdmin } from '@/lib/supabase/server';

const VALID_CODE = /^[a-zA-Z0-9_-]{32,64}$/;
export const validTelegramCode = (code) => VALID_CODE.test(code || '');
const expiresAt = () => new Date(Date.now() - 10 * 60 * 1000).toISOString();

function database() {
  const db = getSupabaseAdmin();
  if (!db) throw new Error('Konfigurasi database server belum lengkap.');
  return db;
}

export async function createTelegramLink(code) {
  const { error } = await database().from('telegram_links').insert({ code });
  if (error) throw error;
}

export async function saveTelegramLink(code, payload) {
  if (!validTelegramCode(code)) return false;
  const { data, error } = await database().from('telegram_links')
    .update({ chat_id: String(payload.chatId), username: payload.username })
    .eq('code', code).gte('updated_at', expiresAt()).is('chat_id', null)
    .select('code').maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

export async function getTelegramLink(code) {
  const { data, error } = await database().from('telegram_links')
    .select('chat_id,username').eq('code', code).gte('updated_at', expiresAt()).maybeSingle();
  if (error) throw error;
  return data;
}
