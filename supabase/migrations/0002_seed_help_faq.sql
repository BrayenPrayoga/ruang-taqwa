-- =============================================================================
-- Seed FAQ bawaan Ruang Taqwa ke content_items.
-- Jalankan setelah 0001_init.sql. Tidak menimpa FAQ yang sudah dikelola admin.
-- =============================================================================

do $$
begin
  if not exists (select 1 from public.content_items where type = 'faq') then
    insert into public.content_items (type, data, sort_order, is_published) values
      (
        'faq',
        '{
          "question": "Kenapa data saya tidak ada di HP lain?",
          "answer": "Jika digunakan tanpa login, data disimpan lokal di perangkat tersebut. Saat masuk akun, data akun disimpan terpisah agar dapat digunakan kembali pada perangkat lain."
        }'::jsonb,
        1,
        true
      ),
      (
        'faq',
        '{
          "question": "Bagaimana cara pindah HP tanpa hilang data?",
          "answer": "Masuk menggunakan akun yang sama pada perangkat baru untuk memuat data akun. Untuk data tamu, gunakan fitur Sinkronisasi Perangkat (P2P) bila diperlukan."
        }'::jsonb,
        2,
        true
      ),
      (
        'faq',
        '{
          "question": "Kenapa lokasi sholat saya salah?",
          "answer": "Ubah kota melalui tombol Edit Profil pada halaman Profil, lalu jadwal sholat akan menggunakan lokasi tersebut."
        }'::jsonb,
        3,
        true
      ),
      (
        'faq',
        '{
          "question": "Apakah aplikasi ini butuh kuota internet?",
          "answer": "Sebagian besar fitur ibadah dan data lokal dapat digunakan tanpa internet. Internet dibutuhkan untuk Ramatalk AI, sinkronisasi akun, pembaruan konten, dan jadwal sholat."
        }'::jsonb,
        4,
        true
      );
  end if;
end
$$;
