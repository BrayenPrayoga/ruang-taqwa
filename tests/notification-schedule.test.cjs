const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const dayjs = require('dayjs');

const context = {
  dayjs,
  utc: require('dayjs/plugin/utc'),
  timezone: require('dayjs/plugin/timezone'),
  getNotificationForDay: (day) => [{ id: `d${day}`, day, title: 'Doa', message: 'Doa harian' }],
};
vm.createContext(context);
const source = fs.readFileSync('src/lib/notificationSchedule.js', 'utf8')
  .replace(/^import .*;$/gm, '')
  .replace('export function dueNotifications', 'function dueNotifications');
vm.runInContext(`${source}\nglobalThis.dueNotifications = dueNotifications;`, context);

const schedule = (timezone, time) => ({ timeZone: timezone, schedule: [{ isoDate: '2026-03-01', timings: { Dzuhur: time } }] });
const now = (time) => dayjs(`2026-03-01T${time}Z`);

test('menggunakan waktu kota dan mengabaikan pengiriman 10 menit setelah jadwal', () => {
  assert.equal(context.dueNotifications(schedule('Asia/Jakarta', '11:51'), 'Jakarta', null, now('04:50:59')).length, 0);
  assert.equal(context.dueNotifications(schedule('Asia/Jakarta', '11:51'), 'Jakarta', null, now('04:51:00')).length, 1);
  assert.equal(context.dueNotifications(schedule('Asia/Jakarta', '11:47'), 'Bandung', null, now('04:47:00')).length, 1);
  assert.equal(context.dueNotifications(schedule('Asia/Makassar', '12:51'), 'Makassar', null, now('04:51:00')).length, 1);
  assert.equal(context.dueNotifications(schedule('Asia/Jakarta', '11:51'), 'Jakarta', null, now('05:01:00')).length, 0);
});

test('menggunakan jam notifikasi Ramadan dan hanya hari yang aktif', () => {
  const ramadhan = { start_date: '2026-03-01', total_days: 30, daily_notification_time: '07:00' };
  const result = context.dueNotifications(schedule('Asia/Jakarta', '11:51'), 'Jakarta', ramadhan, now('00:00:00'));
  assert.equal(result.length, 1);
  assert.equal(result[0].title, 'Doa');
  assert.equal(result[0].key, 'ramadhan:2026-03-01:d1');
});
