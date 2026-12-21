# Ruang Taqwa

Aplikasi ibadah berbasis Next.js dan PWA dengan penyimpanan tamu di perangkat, akun Supabase, konten superadmin, Ramatalk AI, dan notifikasi.

## Menjalankan secara lokal

Siapkan Node.js 20.9 atau lebih baru dan project Supabase. Contoh Docker di bawah menggunakan Node.js 22.

```bash
npm ci
cp .env.example .env.local
```

Isi `.env.local` sesuai petunjuk di bawah, lalu jalankan:

```bash
npm run dev
```

Buka `http://localhost:3000`. Restart server Next.js setelah mengubah `.env.local`. Gunakan `npm run build` untuk memeriksa build produksi.

## Supabase dan migration

1. Buat project di [Supabase](https://supabase.com/dashboard). Ambil **Project URL** dan **anon/publishable key** dari pengaturan API project.
2. Isi `.env.local` untuk development atau file environment server untuk produksi:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://PROJECT_REF.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=isi-anon-atau-publishable-key
   SUPABASE_SERVICE_ROLE_KEY=isi-service-role-key
   ```

   Variabel `NEXT_PUBLIC_` digunakan browser. `SUPABASE_SERVICE_ROLE_KEY` adalah rahasia server untuk administrasi pengguna dan fitur server lainnya. Jangan menggunakan anon key sebagai service-role key, memberi awalan `NEXT_PUBLIC_` pada service-role key, atau membagikan nilainya.
3. Buka **SQL Editor** pada project Supabase yang benar. Jalankan berurutan file dalam [`supabase/migrations`](supabase/migrations), dari `0001_init.sql` hingga migration terbaru. Pada database yang sudah digunakan, jalankan hanya migration yang belum diterapkan; periksa isi file dan cadangkan data sebelum perubahan produksi. SQL yang dijalankan manual tidak otomatis tercatat dalam riwayat Supabase CLI: catat migration yang sudah dijalankan dan selaraskan riwayat sebelum beralih ke CLI.
4. Daftar akun melalui aplikasi. Untuk menjadikan akun pertama superadmin, jalankan SQL berikut di SQL Editor dengan email yang sudah terdaftar:

   ```sql
   update public.profiles
   set role = 'superadmin'
   where email = 'email-anda@example.com';
   ```

   Masuk kembali dan buka `/admin`. Pengguna dan konten selanjutnya dapat dikelola melalui halaman admin.

Migration `0008` membuat tabel jurnal akun, `0009` menyiapkan notifikasi server, dan `0010` mengisi ide tulisan awal dari `src/data/journalPrompts.js`. Data awal ide tulisan tidak menimpa data yang sudah ada.

Tanpa login, data pribadi fitur disimpan lokal di perangkat; setelah login, data akun disimpan terpisah di Supabase. Data tamu tidak otomatis dipindahkan ke akun. Sinkronisasi P2P memindahkan data lokal tamu antarperangkat.

## Login Google

1. Di [Google Auth Platform](https://console.cloud.google.com/auth/clients), pilih project, atur consent screen, lalu buat **OAuth client ID** tipe **Web application**. Jika aplikasi masih dalam mode Testing, tambahkan email penguji sebagai **Test users**.
2. Tambahkan origin yang digunakan pada **Authorized JavaScript origins**, misalnya:

   ```text
   http://localhost:3000
   https://myramadhan.brayenprayoga.com
   ```

3. Pada dashboard Supabase buka **Authentication → Sign In / Providers → Google**. Salin **Callback URL** yang ditampilkan, biasanya `https://PROJECT_REF.supabase.co/auth/v1/callback`, ke **Authorized redirect URIs** di Google Cloud. URL ini adalah callback Supabase, bukan `/auth/callback` aplikasi.
4. Aktifkan Google provider pada Supabase, masukkan **Client ID** dan **Client Secret** dari Google, lalu simpan. Client Secret disimpan di Supabase dan tidak perlu dimasukkan ke environment aplikasi.
5. Di Supabase **Authentication → URL Configuration**, atur **Site URL** ke URL produksi dan tambahkan Redirect URLs untuk lingkungan yang digunakan. Aplikasi menambahkan parameter `next` pada callback; berikut contoh pola yang mencakup parameter tersebut:

   ```text
   http://localhost:3000/auth/callback**
   https://myramadhan.brayenprayoga.com/auth/callback**
   ```

   Ganti domain dan port sesuai lingkungan. `**` mengizinkan variasi setelah callback; batasi daftar URL sesuai kebutuhan.

Jika muncul `Unsupported provider: provider is not enabled`, periksa Google provider pada project yang sesuai dengan `NEXT_PUBLIC_SUPABASE_URL`. Jika muncul `redirect_uri_mismatch`, periksa callback Supabase pada Google Cloud. Referensi: [Google Sign-In di Supabase](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) dan [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls).

## Ramatalk dan 9router

Ramatalk memakai API yang kompatibel OpenAI. Isi environment server:

```env
AI_BASE_URL=http://alamat-9router:20128/v1
AI_API_KEY=isi-api-key-9router
AI_MODEL=RuangTaqwa
AI_EXTRA_HEADERS=
AI_GUEST_SALT=isi-nilai-acak-unik
```

`AI_MODEL` dapat diisi nama combo 9router, misalnya `RuangTaqwa`; model dan fallback combo diatur pada 9router. API key tetap di server. `AI_EXTRA_HEADERS` opsional dan harus berupa objek JSON valid jika diisi. Batas tamu, periode, riwayat, dan prompt mode dapat diubah melalui superadmin. `AI_GUEST_LIMIT`, `AI_GUEST_WINDOW_HOURS`, dan `AI_HISTORY_LIMIT` adalah nilai cadangan jika pengaturan database tidak tersedia.

Dalam Docker, `localhost` merujuk ke container aplikasi, bukan host atau container 9router lain. Jika 9router adalah service Compose pada jaringan yang sama, gunakan nama service dan port internalnya; jika di host atau server lain, gunakan alamat yang dapat diakses container. Pastikan endpoint berakhir `/v1` serta model dan kredensial aktif.

## Telegram dan notifikasi

Untuk menghubungkan bot Telegram, isi environment server:

```env
TELEGRAM_BOT_TOKEN=isi-token-bot
TELEGRAM_BOT_USERNAME=nama_bot_tanpa_at
APP_BASE_URL=https://domain-aplikasi-anda
TELEGRAM_WEBHOOK_SECRET=isi-rahasia-acak
```

`APP_BASE_URL` harus HTTPS publik yang dapat dijangkau Telegram; localhost tidak menerima webhook Telegram secara langsung. Secret webhook hanya boleh berisi huruf, angka, `_`, dan `-`, maksimal 256 karakter. Aplikasi mengatur webhook saat proses menghubungkan bot. Pada Telegram Web, mulai bot melalui tautan yang dibuka aplikasi, lalu kembali dan cek status.

Notifikasi terjadwal saat aplikasi tertutup memerlukan migration `0009`, service-role key, scheduler yang memanggil endpoint setiap menit, dan konfigurasi Web Push untuk perangkat. Telegram memakai token bot yang sama. Petunjuk lengkap, pembuatan VAPID key, dan contoh scheduler Compose tersedia di [docs/notifikasi-server.md](docs/notifikasi-server.md). Jam doa/motivasi diatur di **Admin → Pengaturan Ramadan**.

## Docker di server

Repositori ini belum menyertakan `Dockerfile` atau `compose.yaml`. Jika server sudah memilikinya, sesuaikan konfigurasi yang ada; `build: .` memerlukan Dockerfile dalam direktori build. Berikut contoh jika memulai dari awal.

### 1. Dockerfile

Buat `Dockerfile` di root proyek:

```dockerfile
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
EXPOSE 3000
CMD ["npm", "run", "start"]
```

Buat `.dockerignore` agar dependency lokal dan file rahasia tidak masuk build context:

```text
node_modules
.next
.git
.env
.env.*
npm-debug.log*
```

Variabel `NEXT_PUBLIC_` Next.js ditanam ke kode browser saat **build**, sehingga contoh meneruskannya sebagai build argument. Nilainya memang publik. Jangan kirim service-role key, token bot, atau secret lain sebagai build argument atau salin ke image; berikan rahasia saat runtime.

### 2. Environment dan Compose

Di server, buat `.env.production` dari `.env.example` dan isi nilainya. Simpan file ini di server dan jangan commit ke Git. Contoh `compose.yaml` dengan service `nextjs` dan port 1447:

```yaml
services:
  nextjs:
    container_name: ruang-taqwa
    build:
      context: .
      args:
        NEXT_PUBLIC_SUPABASE_URL: ${NEXT_PUBLIC_SUPABASE_URL:?NEXT_PUBLIC_SUPABASE_URL belum diisi}
        NEXT_PUBLIC_SUPABASE_ANON_KEY: ${NEXT_PUBLIC_SUPABASE_ANON_KEY:?NEXT_PUBLIC_SUPABASE_ANON_KEY belum diisi}
    ports:
      - "1447:3000"
    restart: always
    env_file:
      - .env.production
    environment:
      NODE_ENV: production
```

Sesuaikan `.env.production` dengan nama file yang digunakan di server. Opsi `--env-file` memasok nilai untuk substitusi Compose dan build args; `env_file` di dalam service meneruskan environment saat container berjalan. Nilai `environment` Compose menimpa nilai bernama sama dari `env_file`.

```bash
docker compose --env-file .env.production up -d --build
docker compose --env-file .env.production ps
docker compose --env-file .env.production logs -f nextjs
```

Port `1447` pada host meneruskan ke port `3000` di container. Atur reverse proxy dan HTTPS publik ke port host tersebut. Jika memakai scheduler, tambahkan service dari [panduan notifikasi](docs/notifikasi-server.md) dan sesuaikan nama file env-nya.

### 3. Memperbarui setelah `git pull`

1. Di server, jalankan `git pull` sesuai alur deployment Anda.
2. Periksa `.env.example`, isi variabel baru di file environment server jika diperlukan, lalu jalankan migration Supabase baru yang belum diterapkan secara berurutan.
3. Build ulang dan jalankan container:

   ```bash
   docker compose --env-file .env.production up -d --build
   docker compose --env-file .env.production ps
   docker compose --env-file .env.production logs --tail=100 nextjs
   ```

4. Jika scheduler digunakan, periksa juga `docker compose --env-file .env.production logs --tail=100 notification-scheduler`. Uji login, admin, dan fitur yang berubah. Perubahan `NEXT_PUBLIC_` memerlukan rebuild image; perubahan environment runtime memerlukan pembuatan ulang container.

Jangan memasukkan file `.env`, kunci, atau token ke Git atau membagikannya dalam screenshot. Jika secret terlanjur tersebar, ganti secret di layanan terkait.

## Referensi

- [Dokumentasi Supabase Auth](https://supabase.com/docs/guides/auth)
- [Dokumentasi Supabase migrations](https://supabase.com/docs/guides/local-development/overview)
- [Docker Compose environment](https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/)
- [Next.js environment variables](https://nextjs.org/docs/app/guides/environment-variables)
