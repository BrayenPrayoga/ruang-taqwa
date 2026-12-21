import { NextResponse } from 'next/server';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

dayjs.extend(customParseFormat);

export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const city = (params.get('city') || 'Jakarta').trim();
  const defaultDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const date = params.get('date') || defaultDate;
  const start = dayjs(date, 'YYYY-MM-DD', true);
  if (!city || city.length > 100 || !start.isValid()) return NextResponse.json({ error: 'Kota atau tanggal tidak valid.' }, { status: 400 });

  try {
    const end = start.add(31, 'day');
    const months = [];
    for (let month = start.startOf('month'); !month.isAfter(end, 'month'); month = month.add(1, 'month')) months.push(month);
    const responses = await Promise.all(months.map(async (month) => {
      const query = new URLSearchParams({ city, country: 'Indonesia', method: '20' });
      const response = await fetch(`https://api.aladhan.com/v1/calendarByCity/${month.year()}/${month.month() + 1}?${query}`, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error(`Penyedia jadwal merespons ${response.status}`);
      const body = await response.json();
      if (!Array.isArray(body.data)) throw new Error('Format jadwal tidak valid');
      return body.data;
    }));
    const rawData = responses.flat();
    const timeZone = rawData[0]?.meta?.timezone;
    if (!timeZone) throw new Error('Zona waktu lokasi tidak tersedia');
    const serverTime = new Date();
    const localDate = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(serverTime);
    const scheduleStart = params.get('date') ? start : dayjs(localDate, 'YYYY-MM-DD', true);
    const scheduleEnd = scheduleStart.add(30, 'day');
    const schedule = rawData.map((item) => {
      const itemDate = dayjs(item.date?.gregorian?.date, 'DD-MM-YYYY', true);
      if (!itemDate.isValid() || itemDate.isBefore(scheduleStart, 'day') || itemDate.isAfter(scheduleEnd, 'day')) return null;
      const time = (value) => typeof value === 'string' ? value.split(' ')[0] : null;
      return { date: item.date.readable, isoDate: itemDate.format('YYYY-MM-DD'), hijri: `${item.date.hijri.day} ${item.date.hijri.month.en} ${item.date.hijri.year}`, timings: { Imsak: time(item.timings?.Imsak), Subuh: time(item.timings?.Fajr), Dzuhur: time(item.timings?.Dhuhr), Ashar: time(item.timings?.Asr), Maghrib: time(item.timings?.Maghrib), Isya: time(item.timings?.Isha) } };
    }).filter(Boolean).sort((a, b) => a.isoDate.localeCompare(b.isoDate));
    return NextResponse.json({ location: city, schedule, serverTime: serverTime.toISOString(), timeZone, currentDate: localDate }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Gagal memuat jadwal:', error.message);
    return NextResponse.json({ error: 'Jadwal salat belum tersedia. Coba lagi sebentar.' }, { status: 502 });
  }
}
