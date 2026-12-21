-- Satu konfigurasi Tentang Aplikasi. Dikelola melalui Superadmin.
insert into public.content_items (type, data, sort_order, is_published)
select
  'about',
  '{
    "version": "1.1.0 (PWA Ready)",
    "description": "Ruang Taqwa adalah pendamping ibadah Ramadhan untuk membantu menjaga rutinitas ibadah, membaca Al-Qur’an, mencatat jurnal, dan menjalani Ramadhan dengan lebih bermakna."
  }'::jsonb,
  1,
  true
where not exists (
  select 1 from public.content_items where type = 'about'
);
