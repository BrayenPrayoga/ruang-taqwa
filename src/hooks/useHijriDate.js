'use client';

import dayjs from 'dayjs';
import useRamadhanSettings from '@/hooks/useRamadhanSettings';

/**
 * useHijriDate — menghitung tanggal Hijriah berdasarkan kalender Islam Umal Qura.
 * Menggunakan offset -1 hari (kemarin) sesuai logika aplikasi.
 *
 * @returns {{ hijriDate: string, hijriDay: number }}
 */
const useHijriDate = () => {
  const { settings, loading } = useRamadhanSettings();
  const getHijriDate = () => {
    try {
      const today = new Date();

      const formatter = new Intl.DateTimeFormat('id-ID-u-ca-islamic-umalqura', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Asia/Jakarta',
      });

      const parts = formatter.formatToParts(today);
      const day = parts.find((p) => p.type === 'day')?.value || '';
      const month = parts.find((p) => p.type === 'month')?.value || '';
      const year = parts.find((p) => p.type === 'year')?.value || '';

      const monthCapitalized = month.charAt(0).toUpperCase() + month.slice(1);
      return `${day} ${monthCapitalized} ${year} H`;
    } catch {
      return 'Ramadhan 1447 H';
    }
  };

  const hijriDate = getHijriDate();
  const day = dayjs().startOf('day').diff(dayjs(settings.start_date).startOf('day'), 'day') + 1;
  const hijriDay = !loading && day >= 1 && day <= Number(settings.total_days) ? day : 0;
  const ramadhanStatus = loading ? 'loading' : day < 1 ? 'before' : day > Number(settings.total_days) ? 'after' : 'active';

  return { hijriDate, hijriDay, ramadhanStatus };
};

export default useHijriDate;
