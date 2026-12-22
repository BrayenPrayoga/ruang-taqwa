import localforage from 'localforage';
import { getSupabaseBrowser } from '@/lib/supabase/client';

// Kunci ini disimpan langsung ke user_data untuk akun, tanpa backup saat logout.
export function isAccountFeatureKey(key) {
  return ['ramadhan_tracker', 'custom_habits', 'haid_logs', 'theme', 'telegram_config', 'telegram_sent_notifications', 'myRamadhan_notifCount', 'myramadhan_user_profile'].includes(key)
    || /^(quran_|hadits_|doa_|myRamadhan_quran_settings_)/i.test(key);
}

async function context() {
  const db = getSupabaseBrowser();
  if (!db) return { db: null, user: null };
  const { data, error } = await db.auth.getSession();
  if (error) throw error;
  return { db, user: data.session?.user || null };
}

function reportError(error) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('feature_storage_error', { detail: error.message }));
  return error;
}

const featureStorage = {
  async getItems(keys) {
    try {
      if (!keys.length) return {};
      const { db, user } = await context();
      if (!user) return Object.fromEntries(await Promise.all(keys.map(async (key) => [key, await localforage.getItem(key)])));
      const { data, error } = await db.from('user_data').select('key,value').eq('user_id', user.id).in('key', keys);
      if (error) throw error;
      return Object.fromEntries((data || []).map(({ key, value }) => [key, value]));
    } catch (error) { throw reportError(error); }
  },
  async getItem(key) {
    try {
      const { db, user } = await context();
      if (!user) return await localforage.getItem(key);
      const { data, error } = await db.from('user_data').select('value').eq('user_id', user.id).eq('key', key).maybeSingle();
      if (error) throw error;
      return data?.value ?? null;
    } catch (error) { throw reportError(error); }
  },
  async setItem(key, value) {
    try {
      const { db, user } = await context();
      if (!user) return await localforage.setItem(key, value);
      const { error } = await db.from('user_data').upsert({ user_id: user.id, key, value, updated_at: new Date().toISOString() }, { onConflict: 'user_id,key' });
      if (error) throw error;
      return value;
    } catch (error) { throw reportError(error); }
  },
  async removeItem(key) {
    try {
      const { db, user } = await context();
      if (!user) return await localforage.removeItem(key);
      const { error } = await db.from('user_data').delete().eq('user_id', user.id).eq('key', key);
      if (error) throw error;
    } catch (error) { throw reportError(error); }
  },
};

export default featureStorage;
