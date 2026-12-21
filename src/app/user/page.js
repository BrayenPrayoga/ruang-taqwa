'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Smartphone, LogOut } from 'lucide-react';
import localforage from 'localforage';
import featureStorage from '@/lib/featureStorage';

import useUser from '@/hooks/useUser';
import { getSupabaseBrowser } from '@/lib/supabase/client';
import usePublicContent from '@/hooks/usePublicContent';

import UserProfileCard from '@/components/User/UserProfileCard';
import PreferensiMenuSection from '@/components/User/PreferensiMenuSection';
import BantuanMenuSection from '@/components/User/BantuanMenuSection';

import DrawerConfirmReset from '@/components/User/Drawer/DrawerConfirmReset';
import DrawerConfirmLogout from '@/components/User/Drawer/DrawerConfirmLogout';
import DrawerEditProfil from '@/components/User/Drawer/DrawerEditProfil';
import DrawerDataManagement from '@/components/User/Drawer/DrawerDataManagement';
import DrawerTema from '@/components/User/Drawer/DrawerTema';
import DrawerBantuan from '@/components/User/Drawer/DrawerBantuan';
import DrawerPrivasi from '@/components/User/Drawer/DrawerPrivasi';
import DrawerTentang from '@/components/User/Drawer/DrawerTentang';
import DrawerPengembang from '@/components/User/Drawer/DrawerPengembang';
import DrawerDonasi from '@/components/User/Drawer/DrawerDonasi';
import DrawerSyncDevice from '@/components/User/Drawer/DrawerSyncDevice';
import DrawerGithub from '@/components/User/Drawer/DrawerGithub';
import DrawerTelegram from '@/components/User/Drawer/DrawerTelegram';
import NotificationDeviceButton, { updateNotificationDevice } from '@/components/NotificationDevice';

const DRAWERS = {
  EDIT_PROFIL: 'edit_profil',
  TEMA: 'tema',
  TELEGRAM: 'telegram',
  DATA_MANAGEMENT: 'data_management',
  CONFIRM_RESET: 'confirm_reset',
  CONFIRM_LOGOUT: 'confirm_logout',
  BANTUAN: 'bantuan',
  PRIVASI: 'privasi',
  TENTANG: 'tentang',
  PENGEMBANG: 'pengembang',
  DONASI: 'donasi',
  SYNC_DEVICE: 'sync_device',
  GITHUB: 'github',
};

export default function UserProfile() {
  const router = useRouter();
  const { user, loading, error: userError, refetchUser } = useUser();
  const aboutContent = usePublicContent('about');
  const privacyContent = usePublicContent('privacy');
  const faqContent = usePublicContent('faq');

  const [activeDrawer, setActiveDrawer] = useState(null);
  const closeDrawer = () => setActiveDrawer(null);

  const [theme, setTheme] = useState('light');
  const [editName, setEditName] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [avatar, setAvatar] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [telegramChatId, setTelegramChatId] = useState('');
  const [telegramUsername, setTelegramUsername] = useState('');
  const [telegramLinkCode, setTelegramLinkCode] = useState('');
  const [isTelegramBusy, setIsTelegramBusy] = useState(false);

  useEffect(() => {
    const pendingCode = sessionStorage.getItem('telegram_pending_code');
    if (pendingCode) setTelegramLinkCode(pendingCode);
  }, []);

  const resizeImageToDataUrl = (file, maxSize = 512, quality = 0.82) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
          const width = Math.round(img.width * scale);
          const height = Math.round(img.height * scale);

          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Gagal memproses gambar.'));
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = () => reject(new Error('File gambar tidak valid.'));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error('Gagal membaca file.'));
      reader.readAsDataURL(file);
    });

  // Function untuk memuat data pengguna secara lokal
  useEffect(() => {
    const loadTheme = async () => {
      const savedTheme = (await featureStorage.getItem('theme')) || 'light';
      setTheme(savedTheme);
    };
    const loadTelegramConfig = async () => {
      const config = (await featureStorage.getItem('telegram_config')) || {};
      setTelegramChatId(config.chatId || '');
      setTelegramUsername(config.username || '');
    };

    if (user) {
      setEditName(user.name || '');
      setEditLocation(user.location || '');
      setAvatar(user.avatar || null);
    }

    loadTheme();
    loadTelegramConfig();
  }, [user]);

  // Function untuk mengganti tema aplikasi
  const toggleTheme = async (newTheme) => {
    setTheme(newTheme);
    await featureStorage.setItem('theme', newTheme);
    if (newTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  // Function untuk mengonversi foto profil menjadi base64
  const handleUploadPhoto = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('File harus berupa gambar.');
      return;
    }

    setIsUploading(true);
    try {
      // Kompres agar aman disimpan di localforage
      const optimizedDataUrl = await resizeImageToDataUrl(file);
      setAvatar(optimizedDataUrl);
    } catch (error) {
      alert(error.message || 'Gagal mengunggah foto profil.');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  // Function untuk menyimpan pembaruan profil ke penyimpanan lokal
  const handleSaveProfile = async () => {
    setIsSaving(true);
    try {
      const updatedUser = {
        ...user,
        name: editName,
        location: editLocation,
        avatar,
      };
      const supabase = getSupabaseBrowser();
      const sessionResult = supabase ? await supabase.auth.getSession() : null;
      if (sessionResult?.error) throw sessionResult.error;
      const account = sessionResult?.data?.session?.user;
      if (account && account.id === user?.id && !user?.isGuest) {
        const { data, error } = await supabase
          .from('profiles')
          .update({ name: editName, city: editLocation, avatar_url: avatar })
          .eq('id', user.id).select('id').maybeSingle();
        if (error || !data) throw error || new Error('Profil akun tidak ditemukan.');
      } else if (!account && user?.isGuest) await localforage.setItem('user_profile', updatedUser);
      else throw new Error('Status akun belum tersedia. Coba lagi.');
      window.dispatchEvent(new Event('user_profile_updated'));
      closeDrawer();
    } catch (error) {
      console.error(error);
      throw error;
    } finally {
      setIsSaving(false);
    }
  };

  const handleStartTelegramConnect = async () => {
    setIsTelegramBusy(true);
    try {
      if (!crypto?.randomUUID) throw new Error('Browser tidak mendukung koneksi aman. Gunakan HTTPS dan browser terbaru.');
      const code = crypto.randomUUID();
      const res = await fetch(
        `/api/telegram/connect/init?code=${encodeURIComponent(code)}`,
      );
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.connectUrl) {
        throw new Error(data?.error || 'Gagal memulai koneksi Telegram.');
      }
      setTelegramLinkCode(code);
      sessionStorage.setItem('telegram_pending_code', code);
      window.open(data.connectUrl, '_blank');
      return { ok: true };
    } catch (error) {
      console.error(error);
      return { ok: false, error: error.message };
    } finally {
      setIsTelegramBusy(false);
    }
  };

  const handleCheckTelegramConnect = async () => {
    if (!telegramLinkCode) {
      return {
        ok: false,
        error: 'Klik "Hubungkan Otomatis" dulu sebelum cek status.',
      };
    }

    setIsTelegramBusy(true);
    try {
      const res = await fetch(
        `/api/telegram/connect/status?code=${encodeURIComponent(
          telegramLinkCode,
        )}`,
      );
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.chatId) {
        throw new Error(data?.error || 'Belum terhubung.');
      }

      const config = {
        chatId: String(data.chatId),
        username: data.username || '',
        linkCode: telegramLinkCode,
        connected: true,
      };
      await updateNotificationDevice(user?.location || 'Jakarta', { telegramCode: telegramLinkCode });
      await featureStorage.setItem('telegram_config', config);
      sessionStorage.removeItem('telegram_pending_code');
      setTelegramChatId(config.chatId);
      setTelegramUsername(config.username);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error.message };
    } finally {
      setIsTelegramBusy(false);
    }
  };

  const handleTestTelegram = async () => {
    if (!telegramChatId) {
      return { ok: false, error: 'Telegram belum tersambung.' };
    }
    try {
      const res = await fetch('/api/telegram/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId: telegramChatId }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || 'Gagal kirim pesan test.');
      }
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  };

  const handleDisconnectTelegram = async () => {
    await updateNotificationDevice(user?.location || 'Jakarta', { disconnectTelegram: true });
    await featureStorage.removeItem('telegram_config');
    setTelegramChatId('');
    setTelegramUsername('');
    setTelegramLinkCode('');
    sessionStorage.removeItem('telegram_pending_code');
  };

  // Function untuk mengekspor data lokal menjadi file JSON
  const handleExportData = async () => {
    try {
      const keys = await localforage.keys();
      const exportData = {};
      for (const key of keys) {
        exportData[key] = await localforage.getItem(key);
      }
      const blob = new Blob([JSON.stringify(exportData)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup_myramadhan_${new Date().getTime()}.json`;
      a.click();
    } catch (error) {
      console.error('Export gagal', error);
    }
  };

  // Function untuk mengimpor data dari file JSON ke penyimpanan lokal
  const handleImportData = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = JSON.parse(e.target.result);
        for (const key of Object.keys(data)) {
          await localforage.setItem(key, data[key]);
        }
        alert('Data berhasil diimpor! Aplikasi akan dimuat ulang.');
        window.location.reload();
      } catch (error) {
        alert('Format file tidak valid!');
      }
    };
    reader.readAsText(file);
  };

  // Function untuk menghapus semua data aplikasi
  const executeResetData = async () => {
    const supabase = getSupabaseBrowser();
    if (supabase) {
      const { data, error } = await supabase.auth.getSession();
      if (error || data.session) return;
    }
    if (!user?.isGuest) return;
    try {
      const response = await fetch('/api/notifications/device', { method: 'DELETE' });
      if (!response.ok) throw new Error('Pendaftaran notifikasi belum dapat dihapus.');
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration('/');
        const worker = registration?.active || registration?.waiting || registration?.installing;
        if (worker && new URL(worker.scriptURL).pathname === '/notification-sw.js') {
          const subscription = await registration.pushManager.getSubscription();
          if (subscription) await subscription.unsubscribe();
        }
      }
    } catch (error) { alert(error.message || 'Reset belum berhasil. Coba lagi.'); return; }
    await localforage.clear();
    window.location.href = '/';
  };

  const handleLogout = async () => {
    try {
      const supabase = getSupabaseBrowser();
      if (supabase) {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
      }
      // CloudSync mengembalikan snapshot data tamu perangkat setelah SIGNED_OUT.
      // Jangan menghapus user_profile di sini agar profil tamu yang lama ikut pulih.
      closeDrawer();
      window.location.assign('/');
    } catch (error) {
      alert(error.message || 'Gagal keluar dari akun. Coba lagi.');
    }
  };

  if (loading) {
    return (
      <div className='min-h-screen bg-[#F6F9FC] dark:bg-slate-950 flex justify-center items-center'>
        <div className='w-8 h-8 border-4 border-[#1e3a8a] dark:border-blue-400 border-t-transparent rounded-full animate-spin' />
      </div>
    );
  }

  if (!user) return <div className='p-8 text-center'><p role='alert'>{userError || 'Profil belum tersedia.'}</p><button onClick={refetchUser} className='mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-white'>Coba lagi</button></div>;

  return (
    <div className='min-h-screen bg-[#F6F9FC] dark:bg-slate-950 text-slate-800 dark:text-slate-100 pb-24 transition-colors duration-300'>
      <header className='sticky top-0 z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-100 dark:border-slate-800 px-6 py-4'>
        <div className='max-w-md md:max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto flex items-center gap-3 w-full'>
          <button
            onClick={() => router.push('/')}
            className='p-2 -ml-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors'
          >
            <ArrowLeft
              size={20}
              className='text-slate-600 dark:text-slate-300'
            />
          </button>
          <h1 className='font-bold text-xl text-[#1e3a8a] dark:text-white'>
            User Profile
          </h1>
        </div>
      </header>

      <main className='max-w-md md:max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto p-5 space-y-6 mt-2'>
        <UserProfileCard
          user={user}
          profileData={user}
          locationName={editLocation}
          onEditProfile={() => setActiveDrawer(DRAWERS.EDIT_PROFIL)}
        />

        {user?.isGuest && (
          <button
            onClick={() => router.push('/auth/login?next=/user')}
            className='w-full rounded-2xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-md transition-colors hover:bg-indigo-700'
          >
            Masuk atau buat akun untuk menyimpan data
          </button>
        )}

        {!user?.isGuest && (
          <button
            onClick={() => setActiveDrawer(DRAWERS.CONFIRM_LOGOUT)}
            className='w-full rounded-2xl border border-rose-200 bg-rose-50 py-3 text-sm font-bold text-rose-600 transition-colors hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/20 dark:text-rose-300'
          >
            <span className='flex items-center justify-center gap-2'><LogOut size={17} /> Keluar dari akun</span>
          </button>
        )}

        <div className='flex flex-col md:grid md:grid-cols-2 gap-6 items-start'>
          <div className='space-y-6 w-full order-1'>
            <PreferensiMenuSection
              isGuest={user.isGuest}
              theme={theme}
              isTelegramConnected={Boolean(telegramChatId.trim())}
              onOpenTelegram={() => setActiveDrawer(DRAWERS.TELEGRAM)}
              onOpenTema={() => setActiveDrawer(DRAWERS.TEMA)}
              onOpenData={() => setActiveDrawer(DRAWERS.DATA_MANAGEMENT)}
              onOpenReset={() => setActiveDrawer(DRAWERS.CONFIRM_RESET)}
            />
          </div>

          <div className='w-full order-2'>
            <BantuanMenuSection
              onOpenBantuan={() => setActiveDrawer(DRAWERS.BANTUAN)}
              onOpenPrivasi={() => setActiveDrawer(DRAWERS.PRIVASI)}
              onOpenTentang={() => setActiveDrawer(DRAWERS.TENTANG)}
              onOpenPengembang={() => setActiveDrawer(DRAWERS.PENGEMBANG)}
              onOpenDonasi={() => setActiveDrawer(DRAWERS.DONASI)}
              onOpenGithub={() => setActiveDrawer(DRAWERS.GITHUB)}
            />
          </div>
        </div>

        <div className='grid grid-cols-1 items-start gap-4 md:grid-cols-2 md:gap-6'>
          {user.isGuest && <button
            onClick={() => setActiveDrawer(DRAWERS.SYNC_DEVICE)}
            className='w-full py-4 bg-[#1e3a8a] text-white font-bold rounded-2xl shadow-md hover:bg-blue-800 transition-all flex items-center justify-center gap-2'
          >
            <Smartphone size={18} /> Sinkronisasi Perangkat (P2P)
          </button>}
          <div className={!user.isGuest ? 'md:col-start-2' : ''}>
            <NotificationDeviceButton city={user.location || 'Jakarta'} />
          </div>
        </div>

        <p className='text-center text-[10px] font-medium text-slate-400 dark:text-slate-600 mt-6 md:mt-10 mb-2'>
          Ruang Taqwa &copy; {new Date().getFullYear()}
        </p>
      </main>

      <DrawerConfirmReset
        open={activeDrawer === DRAWERS.CONFIRM_RESET}
        onClose={closeDrawer}
        onConfirm={() => executeResetData()}
      />
      <DrawerConfirmLogout
        open={activeDrawer === DRAWERS.CONFIRM_LOGOUT}
        onClose={closeDrawer}
        onConfirm={handleLogout}
      />
      <DrawerEditProfil
        open={activeDrawer === DRAWERS.EDIT_PROFIL}
        onClose={closeDrawer}
        profileData={{ ...(user || {}), avatar }}
        editName={editName}
        setEditName={setEditName}
        editLocation={editLocation}
        setEditLocation={setEditLocation}
        isUploading={isUploading}
        isSaving={isSaving}
        onUploadPhoto={handleUploadPhoto}
        onSaveProfile={handleSaveProfile}
      />
      <DrawerDataManagement
        open={activeDrawer === DRAWERS.DATA_MANAGEMENT}
        onClose={closeDrawer}
        onExport={handleExportData}
        onImport={handleImportData}
      />
      <DrawerTema
        open={activeDrawer === DRAWERS.TEMA}
        onClose={closeDrawer}
        theme={theme}
        onToggleTheme={(t) => {
          toggleTheme(t);
          closeDrawer();
        }}
      />
      <DrawerTelegram
        open={activeDrawer === DRAWERS.TELEGRAM}
        onClose={closeDrawer}
        onStartConnect={handleStartTelegramConnect}
        onCheckConnect={handleCheckTelegramConnect}
        onSendTest={handleTestTelegram}
        onDisconnect={handleDisconnectTelegram}
        isBusy={isTelegramBusy}
        isConnected={Boolean(telegramChatId.trim())}
        linkCode={telegramLinkCode}
        chatId={telegramChatId}
        username={telegramUsername}
      />
      <DrawerBantuan
        open={activeDrawer === DRAWERS.BANTUAN}
        onClose={closeDrawer}
        items={faqContent.map((item) => item.data)}
      />
      <DrawerPrivasi
        open={activeDrawer === DRAWERS.PRIVASI}
        onClose={closeDrawer}
        items={privacyContent.map((item) => item.data)}
      />
      <DrawerTentang
        open={activeDrawer === DRAWERS.TENTANG}
        onClose={closeDrawer}
        items={aboutContent.map((item) => item.data)}
      />
      <DrawerPengembang
        open={activeDrawer === DRAWERS.PENGEMBANG}
        onClose={closeDrawer}
      />
      <DrawerDonasi
        open={activeDrawer === DRAWERS.DONASI}
        onClose={closeDrawer}
      />
      <DrawerSyncDevice
        open={user.isGuest && activeDrawer === DRAWERS.SYNC_DEVICE}
        onClose={closeDrawer}
      />
      <DrawerGithub
        open={activeDrawer === DRAWERS.GITHUB}
        onClose={closeDrawer}
      />
    </div>
  );
}
