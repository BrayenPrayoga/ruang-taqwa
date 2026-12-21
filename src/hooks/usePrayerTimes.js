'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import useUser from '@/hooks/useUser';
import dayjs from 'dayjs';

export default function usePrayerTimes() {
  const [prayerTimes, setPrayerTimes] = useState(null);
  const [userCity, setUserCity] = useState('Jakarta');
  const { user } = useUser();
  const requestSequence = useRef(0);

  const fetchPrayerTimes = useCallback(async () => {
    const requestId = ++requestSequence.current;
    try {
      if (!user) return;
      const city = user.location || 'Jakarta';
      setUserCity(city);

      const date = dayjs().format('YYYY-MM-DD');
      const res = await fetch(`/api/schedule?city=${encodeURIComponent(city)}&date=${date}`);
      if (!res.ok) throw new Error('Jadwal tidak tersedia');
      const data = await res.json();

      const todayData = data?.schedule?.find((item) => item.isoDate === date)?.timings;
      if (requestId === requestSequence.current) setPrayerTimes(todayData || null);
    } catch (error) {
      if (requestId === requestSequence.current) setPrayerTimes(null);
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

  return { prayerTimes, userCity, fetchPrayerTimes };
}
