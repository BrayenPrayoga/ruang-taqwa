'use client';

import { useEffect, useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import useUser from '@/hooks/useUser';

export async function updateNotificationDevice(city, extra = {}) {
  const response = await fetch('/api/notifications/device', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ city, ...extra }) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Gagal menyimpan notifikasi.');
  return result;
}

function decodeVapidKey(key) {
  const base64 = key.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(key.length / 4) * 4, '=');
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

export function NotificationDeviceSync() {
  const { user } = useUser();
  useEffect(() => {
    if (!user?.location) return;
    let cancelled = false;
    (async () => {
      try {
        const registration = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration('/') : null;
        const worker = registration?.active || registration?.waiting || registration?.installing;
        if (worker && new URL(worker.scriptURL).pathname !== '/notification-sw.js') return;
        const subscription = await registration?.pushManager?.getSubscription();
        if (!cancelled) await updateNotificationDevice(user.location, subscription ? { pushSubscription: subscription.toJSON() } : {});
      } catch (error) { console.error('Gagal menyinkronkan perangkat notifikasi:', error); }
    })();
    return () => { cancelled = true; };
  }, [user?.id, user?.isGuest, user?.location]);
  return null;
}

export default function NotificationDeviceButton({ city }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.getRegistration('/').then(async (registration) => {
      const worker = registration?.active || registration?.waiting || registration?.installing;
      if (worker && new URL(worker.scriptURL).pathname === '/notification-sw.js') {
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          await updateNotificationDevice(city, { pushSubscription: subscription.toJSON() });
          setEnabled(true);
        }
      }
    }).catch(() => setMessage('Status notifikasi belum dapat diperiksa. Coba lagi.'));
  }, [city]);
  const enable = async () => {
    setBusy(true); setMessage('');
    let createdSubscription = null;
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) throw new Error('Browser ini belum mendukung notifikasi PWA. Di iPhone, buka aplikasi dari Layar Utama.');
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') throw new Error('Izin notifikasi belum diberikan.');
      const response = await fetch('/api/notifications/public-key');
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Kunci notifikasi belum tersedia.');
      const existing = await navigator.serviceWorker.getRegistration('/');
      const worker = existing?.active || existing?.waiting || existing?.installing;
      if (worker && new URL(worker.scriptURL).pathname !== '/notification-sw.js') throw new Error('Aplikasi memakai service worker lain. Notifikasi perlu diintegrasikan ke service worker tersebut.');
      const registration = await navigator.serviceWorker.register('/notification-sw.js', { scope: '/' });
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeVapidKey(data.key) });
        createdSubscription = subscription;
      }
      await updateNotificationDevice(city, { pushSubscription: subscription.toJSON() });
      setEnabled(true);
      setMessage('Notifikasi perangkat berhasil diaktifkan.');
    } catch (error) { if (createdSubscription) await createdSubscription.unsubscribe().catch(() => {}); setMessage(error.message || 'Notifikasi belum dapat diaktifkan.'); }
    finally { setBusy(false); }
  };
  const disable = async () => {
    setBusy(true); setMessage('');
    try {
      await updateNotificationDevice(city, { disconnectPush: true });
      const registration = await navigator.serviceWorker.getRegistration('/');
      const subscription = await registration?.pushManager?.getSubscription();
      if (subscription && !(await subscription.unsubscribe())) throw new Error('Izin browser belum dapat dinonaktifkan.');
      setEnabled(false); setMessage('Notifikasi perangkat dinonaktifkan.');
    } catch (error) { setMessage(error.message || 'Notifikasi belum dapat dinonaktifkan.'); }
    finally { setBusy(false); }
  };
  return <div className='space-y-2'><button type='button' onClick={enabled ? disable : enable} disabled={busy} className={`flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl px-4 py-4 font-bold text-white shadow-md transition-colors disabled:cursor-wait disabled:opacity-50 ${enabled ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-700 hover:bg-emerald-800'}`}>{!busy && (enabled ? <BellOff size={18} aria-hidden='true' /> : <Bell size={18} aria-hidden='true' />)}{busy ? 'Memproses...' : enabled ? 'Nonaktifkan notifikasi perangkat' : 'Aktifkan notifikasi perangkat'}</button>{message && <p role='status' className='text-xs text-slate-600 dark:text-slate-300'>{message}</p>}</div>;
}
