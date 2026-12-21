-- Seed kebijakan privasi awal. Tidak menimpa data yang telah dikelola admin.
do $$
begin
  if not exists (select 1 from public.content_items where type = 'privacy') then
    insert into public.content_items (type, data, sort_order, is_published) values
      ('privacy', '{"title":"Data pada perangkat","description":"Data tamu disimpan secara lokal pada perangkat. Data akun dikelola terpisah untuk kebutuhan sinkronisasi akun."}'::jsonb, 1, true),
      ('privacy', '{"title":"Akses data","description":"Kami tidak menjual data pribadi. Data akun hanya digunakan untuk fitur yang Anda pilih, seperti autentikasi dan penyimpanan data akun."}'::jsonb, 2, true),
      ('privacy', '{"title":"Sinkronisasi perangkat","description":"Sinkronisasi data akun berlangsung melalui layanan database yang aman. Data tamu tidak otomatis dipindahkan ke akun."}'::jsonb, 3, true),
      ('privacy', '{"title":"Tanpa iklan & pelacakan","description":"Aplikasi tidak menggunakan iklan pihak ketiga atau skrip pelacak untuk memata-matai aktivitas ibadah Anda."}'::jsonb, 4, true);
  end if;
end
$$;
