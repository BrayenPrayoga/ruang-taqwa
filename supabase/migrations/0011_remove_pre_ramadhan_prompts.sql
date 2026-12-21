-- Hapus hanya ide tulisan kategori Persiapan Batin; catatan jurnal pengguna tetap ada.
delete from public.content_items
where type = 'journal_prompt' and category = 'pre_ramadhan';
