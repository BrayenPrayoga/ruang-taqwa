# Menjalankan notifikasi server

Penjadwal mengirim pengingat salat serta doa dan motivasi Ramadan berdasarkan kota pengguna. Penjadwal harus berjalan setiap menit. Pesan yang sudah lebih dari 10 menit terlambat tidak dikirim. Notifikasi perangkat membutuhkan izin dari pengguna; di iPhone/iPad aplikasi harus dibuka dari Layar Utama.

1. Jalankan `supabase/migrations/0009_notification_scheduler.sql` pada project Supabase yang digunakan server.
2. Buat sepasang kunci dengan `npx --no-install web-push generate-vapid-keys` pada project yang dependency-nya sudah terpasang. Jangan bagikan private key.
3. Tambahkan ke `.env.local` server yang dibaca Compose:

   ```env
   VAPID_PUBLIC_KEY=<public-key>
   VAPID_PRIVATE_KEY=<private-key>
   VAPID_SUBJECT=mailto:admin@domain-anda.com
   NOTIFICATION_CRON_SECRET=<nilai-acak-minimal-32-karakter>
   ```

   Buat rahasia cron dengan `openssl rand -hex 32`. `SUPABASE_SERVICE_ROLE_KEY`, `TELEGRAM_BOT_TOKEN`, dan environment Telegram yang sudah ada juga diperlukan. Jangan bagikan nilai rahasia.
4. Tambahkan service berikut pada `services` di file Docker Compose yang ada. Service `nextjs` tetap menggunakan `env_file: .env.local`.

   ```yaml
   notification-scheduler:
     image: curlimages/curl:8.13.0
     restart: always
     environment:
       NOTIFICATION_CRON_SECRET: ${NOTIFICATION_CRON_SECRET:?NOTIFICATION_CRON_SECRET belum diisi}
     depends_on:
       - nextjs
     entrypoint: ["/bin/sh", "-c"]
     command:
       - |
         while true; do
           if ! curl -fsS --max-time 55 -X POST -H "Authorization: Bearer $$NOTIFICATION_CRON_SECRET" http://nextjs:3000/api/notifications/run; then
             echo "Gagal menjalankan penjadwal notifikasi"
           fi
           sleep 60
         done
   ```

5. Jalankan `docker compose --env-file .env.local up -d --build`, lalu periksa `docker compose logs -f notification-scheduler` dan `docker compose logs -f nextjs`. Opsi `--env-file` diperlukan agar Compose meneruskan rahasia cron ke scheduler; service scheduler tidak perlu menerima token Telegram atau service-role key. Jika Dockerfile menjalankan `npm ci`, pastikan `.npmrc` disalin sebelum perintah tersebut. `.npmrc` menggunakan `legacy-peer-deps` karena kombinasi versi Supabase yang sudah ada memiliki ketidakcocokan peer dependency; uji login setelah deploy.
6. Buka **User Profile**, pilih **Aktifkan notifikasi perangkat**, lalu berikan izin. Untuk Telegram yang tersambung sebelum fitur ini, putuskan lalu hubungkan kembali agar server mendaftarkan tujuan pengiriman. Atur jam doa dan motivasi di **Admin → Pengaturan Ramadan**.

Untuk fitur **Kirim Pesan Test** Telegram, jalankan juga `supabase/migrations/0012_telegram_test_rate_limit.sql`. Pesan tes hanya dikirim ke Telegram yang terhubung pada perangkat dan sesi aktif, dengan jeda minimal satu menit per tujuan. Jika data koneksi belum terdaftar pada perangkat tersebut, hubungkan ulang Telegram. Endpoint `/api/telegram/forward` tidak lagi dipakai; notifikasi terjadwal tetap dikirim oleh scheduler.

Pendaftaran perangkat tamu yang memilih mengaktifkan notifikasi, kota, langganan push, serta tujuan Telegram yang dihubungkan disimpan di server agar pengiriman dapat berlangsung ketika perangkat tidak membuka aplikasi. Data notifikasi tidak otomatis digabung dengan akun ketika pengguna login. Penyimpanan akun dan tamu memakai ruang terpisah pada perangkat, dan hanya ruang yang sedang aktif dikirim.

Pengiriman membutuhkan server, scheduler, layanan jadwal, dan Telegram/Web Push yang berjalan. Server mencatat klaim pengiriman untuk mencegah pengiriman ganda pada pemanggilan scheduler yang berulang. Jika server mati lebih dari 10 menit, pesan yang terlewat tidak dikirim.
