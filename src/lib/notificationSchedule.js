import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { getNotificationForDay } from '@/data/notificationsData';

dayjs.extend(utc);
dayjs.extend(timezone);

export function dueNotifications(schedule, city, ramadhan, now = dayjs()) {
  const localDate = now.tz(schedule.timeZone).format('YYYY-MM-DD');
  const today = schedule.schedule.find((item) => item.isoDate === localDate);
  if (!today) throw new Error(`Jadwal ${city} untuk hari ini tidak tersedia`);
  const due = (time) => {
    if (!/^\d{2}:\d{2}$/.test(time || '')) return null;
    const scheduled = dayjs.tz(`${localDate} ${time}`, schedule.timeZone);
    return !now.isBefore(scheduled) && now.isBefore(scheduled.add(10, 'minute')) ? scheduled : null;
  };
  const events = [];
  for (const prayer of ['Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya']) {
    const time = today.timings[prayer];
    const scheduled = due(time);
    if (scheduled) events.push({ key: `prayer:${localDate}:${prayer}`, title: `Waktu ${prayer} Telah Tiba!`, message: `Sudah masuk waktu ${prayer} untuk ${city} (${time}). Jangan lupa salat dan catat di Tracker.`, expiresAt: scheduled.add(10, 'minute').toISOString() });
  }
  if (ramadhan?.start_date) {
    const day = dayjs(localDate).diff(dayjs(ramadhan.start_date), 'day') + 1;
    const scheduled = due(ramadhan.daily_notification_time || '07:00');
    if (day >= 1 && day <= Number(ramadhan.total_days) && scheduled) {
      for (const notif of getNotificationForDay(day).filter((item) => item.day === day)) {
        events.push({ key: `ramadhan:${ramadhan.start_date}:${notif.id}`, title: notif.title, message: notif.message, expiresAt: scheduled.add(10, 'minute').toISOString() });
      }
    }
  }
  return events;
}
