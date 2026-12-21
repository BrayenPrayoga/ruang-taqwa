'use client';
import { useState, useEffect } from 'react';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import localforage from '@/lib/featureStorage';
import { getNotificationForDay } from '@/data/notificationsData';

dayjs.extend(utc);
dayjs.extend(timezone);

const serverNow = (clock) => clock ? dayjs(clock.serverTime).add(performance.now() - clock.receivedAt, 'millisecond') : null;

/**
 * useNotifications - menyusun daftar notifikasi gabungan:
 *   1. Notifikasi statis berdasarkan hari Hijriah (dari notificationsData)
 *   2. Notifikasi dinamis waktu sholat (jika waktu sudah lewat)
 *
 * @param {boolean} mounted
 * @param {number}  hijriDay
 * @param {object|null} prayerTimes
 * @param {dayjs.Dayjs} currentTime
 *
 * @returns {{ notifications: array, hasUnreadNotif: boolean, markAsRead: Function }}
 */
const useNotifications = (mounted, hijriDay, prayerTimes, currentTime, ramadhanStatus, serverClock) => {
  const [notifications, setNotifications] = useState([]);
  const [hasUnreadNotif, setHasUnreadNotif] = useState(false);

  useEffect(() => {
    if (!mounted) return;

    const dayNum = isNaN(hijriDay) ? 0 : hijriDay;
    const baseNotifs = ramadhanStatus === 'active' || ramadhanStatus === 'before' ? getNotificationForDay(dayNum) : [];
    let dynamicNotifs = [];

    if (prayerTimes && serverClock) {
      const now = serverNow(serverClock);
      const prayers = [
        { key: 'Subuh', label: 'Subuh' },
        { key: 'Dzuhur', label: 'Dzuhur' },
        { key: 'Ashar', label: 'Ashar' },
        { key: 'Maghrib', label: 'Maghrib' },
        { key: 'Isya', label: 'Isya' },
      ];

      prayers.forEach((p) => {
        const timeStr = prayerTimes[p.key];
        if (!timeStr) return;

        if (!/^\d{2}:\d{2}$/.test(timeStr)) return;
        const prayerMoment = dayjs.tz(`${serverClock.currentDate} ${timeStr}`, serverClock.timeZone);

        if (!now.isBefore(prayerMoment)) {
          dynamicNotifs.push({
            id: `prayer_${p.key}_${serverClock.currentDate.replaceAll('-', '')}`,
            day: dayNum,
            title: `Waktu ${p.label} Telah Tiba!`,
            message: `Udah masuk waktu ${p.label} nih! Jangan lupa sholat ya, dan catat di Tracker.`,
            type: 'prayer',
            scheduledAt: prayerMoment.toISOString(),
            timeZone: serverClock.timeZone,
          });
        }
      });
    }

    setNotifications([...dynamicNotifs.reverse(), ...baseNotifs]);
  }, [mounted, prayerTimes, serverClock, currentTime.hour(), currentTime.minute(), hijriDay, ramadhanStatus]);

  // Cek apakah ada notif baru yang belum dibaca
  useEffect(() => {
    const checkUnread = async () => {
      const lastReadRaw =
        (await localforage.getItem('myRamadhan_notifCount')) || '0';
      const lastReadCount = parseInt(lastReadRaw, 10);
      if (notifications.length > lastReadCount) {
        setHasUnreadNotif(true);
      }
    };

    checkUnread();
  }, [notifications]);

  const markAsRead = async () => {
    setHasUnreadNotif(false);
    await localforage.setItem(
      'myRamadhan_notifCount',
      notifications.length.toString(),
    );
  };

  return { notifications, hasUnreadNotif, markAsRead };
};

export default useNotifications;
