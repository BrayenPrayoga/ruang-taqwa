-- Pastikan mode awal Ramatalk tersedia.
-- Tidak menimpa prompt atau konfigurasi mode yang sudah dikelola superadmin.

insert into public.ai_modes (id, label, icon, system_prompt, temperature, max_tokens, sort_order, is_active) values
  ('ngobrol', 'Ngobrol', 'MessageCircle', 'Jadilah teman ngobrol yang empatik. Dengarkan dulu, kemudian beri dukungan spiritual yang ringan dan tidak menghakimi.', 0.5, 1024, 1, true),
  ('doa', 'Cari Doa', 'Heart', 'Berikan doa Arab, latin, arti, dan sumber jika tersedia. Utamakan lafaz yang lazim di Indonesia.', 0.5, 1024, 2, true),
  ('surah', 'Cari Surah', 'BookOpen', 'Jelaskan Al-Quran dengan ringkas. Untuk surah panjang, tanyakan rentang ayat atau tema terlebih dahulu.', 0.5, 1024, 3, true),
  ('fiqih', 'Tanya Fiqih', 'Scale', 'Jelaskan hukum, dalil, penjelasan, dan perbedaan pendapat dengan adil. Ini referensi awal, bukan fatwa.', 0.5, 1024, 4, true),
  ('hadits', 'Cari Hadits', 'ScrollText', 'Sebutkan perawi dan derajat hadits bila yakin. Jangan mengarang sumber atau nomor hadits.', 0.5, 1024, 5, true)
on conflict (id) do nothing;
