'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import useUser from '@/hooks/useUser';

export default function usePrayerTimes() {
  const [prayerTimes, setPrayerTimes] = useState(null);
  const [userCity, setUserCity] = useState('Jakarta');
  const [serverClock, setServerClock] = useState(null);
  const { user } = useUser();
  const requestSequence = useRef(0);

  const fetchPrayerTimes = useCallback(async () => {
    const requestId = ++requestSequence.current;
    try {
      if (!user) return;
      const city = user.location || 'Jakarta';
      setUserCity(city);

      const res = await fetch(`/api/schedule?city=${encodeURIComponent(city)}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Jadwal tidak tersedia');
      const data = await res.json();

      const todayData = data?.schedule?.find((item) => item.isoDate === data.currentDate)?.timings;
      if (requestId === requestSequence.current) {
        setPrayerTimes(todayData || null);
        setServerClock({ serverTime: data.serverTime, timeZone: data.timeZone, currentDate: data.currentDate, receivedAt: performance.now() });
      }
    } catch (error) {
      if (requestId === requestSequence.current) { setPrayerTimes(null); setServerClock(null); }
      console.error('Gagal memuat jadwal sholat:', error);
    }
  }, [user?.id, user?.isGuest, user?.location]);

  useEffect(() => {
    fetchPrayerTimes();

    const handleProfileUpdate = () => {
      fetchPrayerTimes();
    };

    window.addEventListener('user_profile_updated', handleProfileUpdate);
    return () => {
      window.removeEventListener('user_profile_updated', handleProfileUpdate);
    };
  }, [fetchPrayerTimes]);

  useEffect(() => {
    if (!serverClock) return undefined;
    const timer = window.setInterval(() => {
      const now = new Date(new Date(serverClock.serverTime).getTime() + performance.now() - serverClock.receivedAt);
      const date = new Intl.DateTimeFormat('en-CA', { timeZone: serverClock.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
      if (date !== serverClock.currentDate) fetchPrayerTimes();
    }, 60000);
    return () => window.clearInterval(timer);
  }, [serverClock, fetchPrayerTimes]);

  return { prayerTimes, userCity, serverClock, fetchPrayerTimes };
}
