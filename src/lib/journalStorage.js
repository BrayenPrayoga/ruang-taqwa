import localforage from 'localforage';
import { getSupabaseBrowser } from '@/lib/supabase/client';

const KEY = 'journal_entries';

async function storageContext() {
  const db = getSupabaseBrowser();
  if (!db) return { db: null, user: null };
  const { data, error } = await db.auth.getSession();
  if (error) throw error;
  return { db, user: data.session?.user || null };
}

export async function listJournals() {
  const { db, user } = await storageContext();
  if (!user) return (await localforage.getItem(KEY)) || [];
  const { data, error } = await db.from('journal_entries').select('id,category,title,content,mood,created_at').eq('user_id', user.id).order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function saveJournal(entry) {
  const { db, user } = await storageContext();
  if (!user) {
    const entries = (await localforage.getItem(KEY)) || [];
    await localforage.setItem(KEY, [entry, ...entries]);
    return;
  }
  const { error } = await db.from('journal_entries').insert({ ...entry, user_id: user.id });
  if (error) throw error;
}

export async function deleteJournal(id) {
  const { db, user } = await storageContext();
  if (!user) {
    const entries = (await localforage.getItem(KEY)) || [];
    await localforage.setItem(KEY, entries.filter((entry) => entry.id !== id));
    return;
  }
  const { data, error } = await db.from('journal_entries').delete().eq('user_id', user.id).eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('Jurnal tidak ditemukan atau tidak dapat dihapus.');
}
