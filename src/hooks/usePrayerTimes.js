'use client';

import { useState, useEffect, useCallback } from 'react';
import useUser from '@/hooks/useUser';

export default function usePrayerTimes() {
  const [prayerTimes, setPrayerTimes] = useState(null);
  const [userCity, setUserCity] = useState('Jakarta');
  const { user } = useUser();

  const fetchPrayerTimes = useCallback(async () => {
    try {
      if (!user) return;
      const city = user.location || 'Jakarta';
      setUserCity(city);

      const res = await fetch(`/api/schedule?city=${encodeURIComponent(city)}`);
      const data = await res.json();

      const todayData = data?.schedule?.[0]?.timings;
      if (todayData) {
        setPrayerTimes(todayData);
      }
    } catch (error) {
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
