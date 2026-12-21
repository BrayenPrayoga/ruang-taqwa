-- Data awal ide tulisan jurnal dari src/data/journalPrompts.js.
-- Data yang sudah dikelola admin tidak ditimpa.
do $$
begin
  if not exists (select 1 from public.content_items where type = 'journal_prompt') then
    insert into public.content_items (type, category, data, sort_order, is_published)
    select 'journal_prompt', category.key, jsonb_build_object('text', prompt.value),
           prompt.ordinality::integer, true
    from jsonb_each($prompts${"daily":["Apa satu hal kecil yang bikin kamu tersenyum hari ini?","Siapa orang yang paling ingin kamu doakan hari ini, dan kenapa?","Ada kejadian apa hari ini yang bikin kamu belajar sabar?","Ibadah apa yang rasanya paling nikmat dan khusyuk hari ini?","Kalau hari ini adalah sebuah bab di buku, apa judulnya?"],"syukur":["Sebutkan 3 nikmat Allah hari ini yang sering kamu anggap remeh!","Siapa orang yang kehadirannya sangat kamu syukuri hari ini?","Makanan atau minuman apa yang paling terasa nikmat hari ini?","Momen apa hari ini yang membuat hatimu merasa hangat dan tenang?"],"ikhlaskan":["Adakah amarah yang masih kamu pendam hari ini? Yuk, luapkan di sini lalu ikhlaskan.","Apa satu hal di luar kendalimu yang bikin kamu cemas hari ini?","Kebiasaan buruk apa yang rasanya masih susah banget dilepas?","Siapa yang perlu kamu maafkan hari ini (termasuk memaafkan diri sendiri)?"],"pre_ramadhan":["Apa hal yang paling kamu sesali dari Ramadhan tahun lalu?","Apa satu target spiritual terbesar kamu tahun ini?","Apa ketakutan terbesarmu menghadapi bulan Ramadhan kali ini?"],"bebas":["Tuliskan apa saja yang melintas di pikiranmu saat ini...","Ada cerita atau kejadian apa hari ini yang ingin kamu abadikan?","Silakan tumpahkan segala rasamu di sini tanpa batasan."]}$prompts$::jsonb) as category(key, prompts)
    cross join lateral jsonb_array_elements_text(category.prompts) with ordinality as prompt(value, ordinality);
  end if;
end
$$;
