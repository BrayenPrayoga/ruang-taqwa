'use client';

import { useEffect, useState } from 'react';
import { getSupabaseBrowser } from '@/lib/supabase/client';

export const DEFAULT_RAMADHAN = { start_date: '2026-02-19', total_days: 30, hijri_year: '1447', daily_notification_time: '07:00' };

let pendingSettings = null;
function fetchSettings(db) {
  if (!pendingSettings) {
    const pending = Promise.resolve(db.from('app_settings').select('value').eq('key', 'ramadhan').maybeSingle());
    pendingSettings = pending;
    pending.finally(() => {
      if (pendingSettings === pending) pendingSettings = null;
    }).catch(() => {});
  }
  return pendingSettings;
}

export default function useRamadhanSettings() {
  const [settings, setSettings] = useState(DEFAULT_RAMADHAN);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    const db = getSupabaseBrowser();
    if (!db) { setLoading(false); return; }
    fetchSettings(db).then(({ data, error }) => {
      if (cancelled) return;
      if (!error && data?.value) setSettings({ ...DEFAULT_RAMADHAN, ...data.value });
      if (error) console.error('Gagal memuat pengaturan Ramadan:', error.message);
      setLoading(false);
    }).catch((error) => {
      if (!cancelled) { console.error('Gagal memuat pengaturan Ramadan:', error); setLoading(false); }
    });
    return () => { cancelled = true; };
  }, []);
  return { settings, loading };
}
