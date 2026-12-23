'use client';

import { useEffect, useState } from 'react';
import localforage from 'localforage';
import { getSupabaseBrowser } from '@/lib/supabase/client';
import { isAccountFeatureKey } from '@/lib/featureStorage';

const GUEST_SNAPSHOT = '__ruang_taqwa_guest_snapshot';
const ACTIVE_USER = '__ruang_taqwa_active_user';
const META_KEYS = new Set([GUEST_SNAPSHOT, ACTIVE_USER]);

async function clearVisibleData() {
  const keys = await localforage.keys();
  await Promise.all(keys.filter((key) => !META_KEYS.has(key)).map((key) => localforage.removeItem(key)));
}

async function snapshotGuestData() {
  const keys = await localforage.keys();
  const entries = await Promise.all(keys.filter((key) => !META_KEYS.has(key)).map(async (key) => [key, await localforage.getItem(key)]));
  await localforage.setItem(GUEST_SNAPSHOT, Object.fromEntries(entries));
}

async function restoreGuestData() {
  const snapshot = await localforage.getItem(GUEST_SNAPSHOT);
  await clearVisibleData();
  if (snapshot && typeof snapshot === 'object') {
    await Promise.all(Object.entries(snapshot).map(([key, value]) => localforage.setItem(key, value)));
  }
}

// Ruang data tamu dan akun sengaja dipisah:
// - Tamu = satu data lokal bersama pada perangkat.
// - Saat masuk, data tamu disimpan sebagai snapshot perangkat dan akun memulai
//   data baru (atau memuat backup akun yang telah ada di Supabase).
// - Saat keluar, data tamu tadi dipulihkan kembali.
export default function CloudSync() {
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    const onError = () => setStorageError(true);
    window.addEventListener('feature_storage_error', onError);
    return () => window.removeEventListener('feature_storage_error', onError);
  }, []);
  useEffect(() => {
    const supabase = getSupabaseBrowser();
    if (!supabase) return undefined;
    let activeUser = null;
    let transition = Promise.resolve();
    const enqueue = (work) => {
      transition = transition.then(work).catch((error) => {
        console.error('Gagal menyiapkan data perangkat:', error);
        setStorageError(true);
      });
    };

    const backup = async (user) => {
      if (!user) return;
      const keys = await localforage.keys();
      const rows = await Promise.all(keys.filter((key) => !META_KEYS.has(key) && key !== 'journal_entries' && key !== 'user_profile' && !isAccountFeatureKey(key)).map(async (key) => ({
        user_id: user.id, key, value: await localforage.getItem(key), updated_at: new Date().toISOString(),
      })));
      if (rows.length) await supabase.from('user_data').upsert(rows, { onConflict: 'user_id,key' });
    };

    const enterAccount = async (user) => {
      if (activeUser?.id === user.id) return;
      const previousUserId = await localforage.getItem(ACTIVE_USER);
      if (previousUserId !== user.id) {
        // Tidak pernah memindahkan data tamu ke akun yang baru masuk.
        if (!previousUserId) await snapshotGuestData();
        await clearVisibleData();
      }
      const { data: cloudRows } = await supabase.from('user_data').select('key,value').eq('user_id', user.id);
      if (cloudRows?.length) {
        await Promise.all(cloudRows.filter(({ key }) => key !== 'journal_entries' && key !== 'user_profile' && !isAccountFeatureKey(key)).map(({ key, value }) => localforage.setItem(key, value)));
      }
      await localforage.setItem(ACTIVE_USER, user.id);
      activeUser = user;
      window.dispatchEvent(new Event('account_data_restored'));
    };

    const leaveAccount = async () => {
      const userToBackup = activeUser;
      if (userToBackup) await backup(userToBackup);
      activeUser = null;
      await localforage.removeItem(ACTIVE_USER);
      await restoreGuestData();
      window.dispatchEvent(new Event('user_profile_updated'));
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // Callback Supabase memegang lock internal Auth. Jangan await query
      // Supabase/localForage di dalamnya karena dapat membuat sign-in deadlock.
      setTimeout(() => {
        if (session?.user) enqueue(() => enterAccount(session.user));
        else if (event === 'SIGNED_OUT') enqueue(async () => {
          if (activeUser || await localforage.getItem(ACTIVE_USER)) await leaveAccount();
        });
        else if (event === 'INITIAL_SESSION') enqueue(async () => {
          // INITIAL_SESSION null juga dapat terjadi saat refresh gagal karena jaringan.
          // Pastikan pemeriksaan berhasil sebelum memulihkan data tamu.
          const { data, error } = await supabase.auth.getSession();
          if (error) throw error;
          if (data.session?.user) await enterAccount(data.session.user);
          else if (activeUser || await localforage.getItem(ACTIVE_USER)) await leaveAccount();
        });
      }, 0);
    });
    const onPageHide = () => { backup(activeUser); };
    window.addEventListener('pagehide', onPageHide);
    return () => { subscription.unsubscribe(); window.removeEventListener('pagehide', onPageHide); };
  }, []);
  return storageError ? <div role='alert' className='fixed bottom-4 left-4 right-4 z-[10000] mx-auto flex max-w-lg items-center justify-between gap-3 rounded-xl bg-rose-700 p-4 text-sm text-white shadow-xl'><span>Data tidak dapat dibaca atau disimpan. Periksa koneksi lalu coba lagi.</span><button onClick={() => setStorageError(false)} aria-label='Tutup'>✕</button></div> : null;
}
