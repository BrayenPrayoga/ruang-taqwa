import localforage from 'localforage';
import { getSupabaseBrowser } from '@/lib/supabase/client';

// Hanya data tamu yang digunakan fitur saat ini. Identitas sesi, snapshot akun,
// koneksi Telegram dan izin notifikasi perangkat tidak ikut dipindahkan.
const GUEST_KEYS = new Set([
  'user_profile', 'myramadhan_user_profile', 'ramadhan_tracker', 'custom_habits',
  'journal_entries', 'haid_logs', 'quran_bookmarks', 'quran_lastread',
  'quran_settings', 'hadits_bookmarks', 'hadits_lastread', 'hadits_settings',
  'doa_bookmarks_local', 'doa_custom_local', 'doa_settings_local',
  'myRamadhan_quran_settings_local', 'theme',
]);
const MAX_BYTES = 5 * 1024 * 1024;

export async function assertGuestSync() {
  const supabase = getSupabaseBrowser();
  if (supabase) {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error('Status login tidak dapat diperiksa. Coba lagi.');
    if (data.session?.user) throw new Error('Sinkronisasi P2P hanya tersedia tanpa login.');
  }
  if (await localforage.getItem('__ruang_taqwa_active_user')) {
    throw new Error('Data tamu masih dipulihkan. Tunggu sebentar lalu coba lagi.');
  }
}

export function validateGuestSync(payload) {
  if (!payload || payload.version !== 1 || !payload.data || typeof payload.data !== 'object' || Array.isArray(payload.data)) {
    throw new Error('Data yang diterima tidak valid.');
  }
  const entries = Object.entries(payload.data);
  if (!entries.length || entries.some(([key, value]) => !GUEST_KEYS.has(key) || value == null)) {
    throw new Error('Data yang diterima tidak valid atau kosong.');
  }
  if (payload.data.user_profile && payload.data.user_profile.isGuest !== true) {
    throw new Error('Profil akun tidak dapat dipindahkan melalui P2P.');
  }
  if (new TextEncoder().encode(JSON.stringify(payload)).length > MAX_BYTES) {
    throw new Error('Data terlalu besar untuk dipindahkan.');
  }
  return entries;
}

export async function exportGuestSync() {
  await assertGuestSync();
  const entries = await Promise.all([...GUEST_KEYS].map(async (key) => [key, await localforage.getItem(key)]));
  await assertGuestSync();
  const data = Object.fromEntries(entries.filter(([key, value]) => value != null && (key !== 'user_profile' || value.isGuest === true)));
  const payload = { version: 1, data };
  validateGuestSync(payload);
  return payload;
}

export async function importGuestSync(payload) {
  const entries = validateGuestSync(payload);
  await assertGuestSync();
  for (const [key, value] of entries) {
    await localforage.setItem(key, value);
  }
}
