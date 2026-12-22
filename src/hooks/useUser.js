'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import localforage from 'localforage';
import { getSupabaseBrowser } from '@/lib/supabase/client';

const withTimeout = (promise, ms = 8000) => Promise.race([
  promise,
  new Promise((_, reject) => setTimeout(() => reject(new Error('Pemeriksaan akun memakan waktu terlalu lama.')), ms)),
]);

// Komponen yang dipasang bersamaan cukup berbagi satu permintaan profil per akun.
const pendingProfiles = new Map();
const handledProfileEvents = new WeakSet();
function loadProfile(db, userId) {
  if (!pendingProfiles.has(userId)) {
    const pending = Promise.resolve(db.from('profiles').select('name,city,avatar_url,role').eq('id', userId).maybeSingle());
    pendingProfiles.set(userId, pending);
    pending.finally(() => {
      if (pendingProfiles.get(userId) === pending) pendingProfiles.delete(userId);
    }).catch(() => {});
  }
  return pendingProfiles.get(userId);
}

export default function useUser() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const sequence = useRef(0);

  const loadUser = useCallback(async () => {
    const requestId = ++sequence.current;
    try {
      const supabase = getSupabaseBrowser();
      const sessionResult = supabase ? await withTimeout(supabase.auth.getSession()) : null;
      if (sessionResult?.error) throw sessionResult.error;
      const authUser = sessionResult?.data?.session?.user;
      let nextUser;
      if (authUser) {
        const result = await withTimeout(loadProfile(supabase, authUser.id));
        if (result.error) throw result.error;
        const profile = result.data;
        const providerAvatar = authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || null;
        nextUser = { id: authUser.id, email: authUser.email, name: profile?.name || authUser.user_metadata?.full_name || authUser.email?.split('@')[0], avatar: profile?.avatar_url || providerAvatar, avatarFallback: providerAvatar, location: profile?.city || 'Jakarta', role: profile?.role || 'user', isGuest: false };
      } else {
        // Jangan menampilkan profil akun terakhir sebagai profil tamu.
        const localUser = await localforage.getItem('user_profile');
        nextUser = localUser?.isGuest ? localUser : { name: 'Sahabat', avatar: null, location: 'Bandung', isGuest: true };
      }
      if (requestId === sequence.current) { setUser(nextUser); setError(''); }
    } catch (err) {
      if (requestId === sequence.current) { setError('Profil belum dapat dimuat. Periksa koneksi dan coba lagi.'); console.error('Gagal memuat profil:', err); }
    } finally {
      if (requestId === sequence.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
    const handleProfileUpdate = (event) => {
      if (!handledProfileEvents.has(event)) {
        handledProfileEvents.add(event);
        pendingProfiles.clear();
      }
      loadUser();
    };
    window.addEventListener('user_profile_updated', handleProfileUpdate);
    const supabase = getSupabaseBrowser();
    const { data: authListener } = supabase?.auth.onAuthStateChange((event) => {
      if (!['INITIAL_SESSION', 'SIGNED_IN', 'SIGNED_OUT', 'USER_UPDATED'].includes(event)) return;
      sequence.current++;
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') { setUser(null); setLoading(true); }
      setTimeout(loadUser, 0);
    }) || { data: {} };
    return () => { sequence.current++; window.removeEventListener('user_profile_updated', handleProfileUpdate); authListener?.subscription?.unsubscribe(); };
  }, [loadUser]);

  return { user, loading, error, refetchUser: loadUser };
}
