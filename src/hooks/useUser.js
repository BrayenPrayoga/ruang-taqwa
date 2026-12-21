'use client';

import { useState, useEffect } from 'react';
import localforage from 'localforage';
import { getSupabaseBrowser } from '@/lib/supabase/client';

const withTimeout = (promise, fallback, ms = 4000) =>
  Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);

export default function useUser() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUser = async () => {
    try {
      const supabase = getSupabaseBrowser();
      if (supabase) {
        // getSession membaca cookie/storage browser; jauh lebih cepat daripada
        // getUser yang selalu memverifikasi token ke jaringan.
        const sessionResult = await withTimeout(
          supabase.auth.getSession(),
          { data: { session: null } },
        );
        const authUser = sessionResult?.data?.session?.user;
        if (authUser) {
          // Jangan menahan seluruh halaman hanya karena profil database lambat.
          // Identitas dari session sudah cukup untuk langsung merender UI.
          const sessionUser = {
            id: authUser.id,
            email: authUser.email,
            name: authUser.user_metadata?.full_name || authUser.email?.split('@')[0],
            avatar: authUser.user_metadata?.avatar_url || null,
            location: 'Jakarta',
            role: 'user',
            isGuest: false,
          };
          setUser(sessionUser);
          setLoading(false);
          const profileResult = await withTimeout(
            supabase.from('profiles').select('*').eq('id', authUser.id).maybeSingle(),
            { data: null },
          );
          const profile = profileResult?.data;
          const loggedInUser = {
            id: authUser.id,
            email: authUser.email,
            name: profile?.name || authUser.user_metadata?.full_name || authUser.email?.split('@')[0],
            avatar: profile?.avatar_url || authUser.user_metadata?.avatar_url || null,
            location: profile?.city || 'Jakarta',
            role: profile?.role || 'user',
            isGuest: false,
          };
          await localforage.setItem('user_profile', loggedInUser);
          setUser(loggedInUser);
          return;
        }
      }
      let localUser = await localforage.getItem('user_profile');

      if (!localUser) {
        localUser = {
          name: 'Sahabat',
          avatar: null,
          location: 'Bandung',
          createdAt: new Date().toISOString(),
          isGuest: true,
        };
        await localforage.setItem('user_profile', localUser);
      }

      setUser(localUser);
    } catch (error) {
      console.error('Gagal memuat profil pengguna lokal:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUser();

    const handleProfileUpdate = () => {
      loadUser();
    };

    window.addEventListener('user_profile_updated', handleProfileUpdate);
    const supabase = getSupabaseBrowser();
    const { data: authListener } = supabase?.auth.onAuthStateChange(() => {
      // Hindari memanggil Auth/Supabase kembali saat callback masih memegang lock.
      setTimeout(loadUser, 0);
    }) || { data: {} };
    return () => {
      window.removeEventListener('user_profile_updated', handleProfileUpdate);
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  return { user, loading, refetchUser: loadUser };
}
