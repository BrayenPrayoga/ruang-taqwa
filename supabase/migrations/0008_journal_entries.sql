-- Jurnal akun disimpan terpisah untuk setiap pengguna.
create table if not exists public.journal_entries (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  category text not null,
  title text not null,
  content text not null,
  mood text not null default '',
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.journal_entries enable row level security;
drop policy if exists "journal_entries_own" on public.journal_entries;
create policy "journal_entries_own" on public.journal_entries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists journal_entries_user_created_idx
  on public.journal_entries (user_id, created_at desc);

-- Salin backup jurnal akun lama yang sudah ada di Supabase, tanpa menimpa data baru.
insert into public.journal_entries (user_id, id, category, title, content, mood, created_at)
select u.user_id, entry->>'id', coalesce(entry->>'category', 'bebas'),
  coalesce(entry->>'title', 'Catatan Harian'), coalesce(entry->>'content', ''),
  coalesce(entry->>'mood', ''), coalesce((entry->>'created_at')::timestamptz, now())
from public.user_data u
cross join lateral jsonb_array_elements(case when jsonb_typeof(u.value) = 'array' then u.value else '[]'::jsonb end) entry
where u.key = 'journal_entries' and nullif(entry->>'id', '') is not null
on conflict (user_id, id) do nothing;
