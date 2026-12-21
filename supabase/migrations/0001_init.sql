-- =============================================================================
-- Ruang Taqwa: skema awal
-- Jalankan di Supabase SQL Editor (atau `supabase db push`).
-- Aman dijalankan ulang (idempotent sejauh memungkinkan).
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. PROFILES & ROLE
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  name        text,
  avatar_url  text,
  city        text,
  role        text not null default 'user' check (role in ('user', 'superadmin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Helper: apakah user yang sedang login adalah superadmin?
-- SECURITY DEFINER supaya tidak terjadi rekursi RLS saat dipakai di policy profiles.
create or replace function public.is_superadmin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'superadmin'
  );
$$;

-- Buat profil otomatis saat user baru mendaftar (email / Google)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(new.email, '@', 1)
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Cegah user biasa menaikkan role-nya sendiri
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- auth.uid() null = dijalankan dari SQL Editor / service role → diizinkan
  if new.role is distinct from old.role
     and auth.uid() is not null
     and not public.is_superadmin() then
    raise exception 'Hanya superadmin yang boleh mengubah role';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or public.is_superadmin());

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin" on public.profiles
  for update using (auth.uid() = id or public.is_superadmin());

drop policy if exists "profiles_delete_admin" on public.profiles;
create policy "profiles_delete_admin" on public.profiles
  for delete using (public.is_superadmin());

-- -----------------------------------------------------------------------------
-- 2. DATA USER (key-value, mirror dari penyimpanan lokal / IndexedDB)
-- -----------------------------------------------------------------------------
create table if not exists public.user_data (
  user_id     uuid not null references auth.users (id) on delete cascade,
  key         text not null,
  value       jsonb,
  updated_at  timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.user_data enable row level security;

drop policy if exists "user_data_own" on public.user_data;
create policy "user_data_own" on public.user_data
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "user_data_admin_read" on public.user_data;
create policy "user_data_admin_read" on public.user_data
  for select using (public.is_superadmin());

-- -----------------------------------------------------------------------------
-- 3. KONTEN DINAMIS (dikelola superadmin, dibaca publik)
-- -----------------------------------------------------------------------------
create table if not exists public.content_items (
  id            uuid primary key default gen_random_uuid(),
  type          text not null,          -- quote | study_material | notification | fiqih | journal_prompt
  category      text,                   -- mis. key kategori fiqih
  data          jsonb not null default '{}'::jsonb,
  sort_order    integer not null default 0,
  is_published  boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists content_items_type_idx
  on public.content_items (type, is_published, sort_order);

alter table public.content_items enable row level security;

drop policy if exists "content_public_read" on public.content_items;
create policy "content_public_read" on public.content_items
  for select using (is_published or public.is_superadmin());

drop policy if exists "content_admin_write" on public.content_items;
create policy "content_admin_write" on public.content_items
  for all using (public.is_superadmin()) with check (public.is_superadmin());

-- -----------------------------------------------------------------------------
-- 4. MODE AI (prompt Ramatalk) & PENGATURAN APLIKASI
-- -----------------------------------------------------------------------------
create table if not exists public.ai_modes (
  id             text primary key,       -- ngobrol | doa | surah | fiqih | hadits | ...
  label          text not null,
  icon           text,                   -- nama ikon lucide
  system_prompt  text not null,
  temperature    numeric(3, 2) not null default 0.5,
  max_tokens     integer not null default 1024,
  sort_order     integer not null default 0,
  is_active      boolean not null default true,
  updated_at     timestamptz not null default now()
);

alter table public.ai_modes enable row level security;

drop policy if exists "ai_modes_public_read" on public.ai_modes;
create policy "ai_modes_public_read" on public.ai_modes
  for select using (is_active or public.is_superadmin());

drop policy if exists "ai_modes_admin_write" on public.ai_modes;
create policy "ai_modes_admin_write" on public.ai_modes
  for all using (public.is_superadmin()) with check (public.is_superadmin());

create table if not exists public.app_settings (
  key         text primary key,          -- ramadhan | ai
  value       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

alter table public.app_settings enable row level security;

drop policy if exists "app_settings_public_read" on public.app_settings;
create policy "app_settings_public_read" on public.app_settings
  for select using (true);

drop policy if exists "app_settings_admin_write" on public.app_settings;
create policy "app_settings_admin_write" on public.app_settings
  for all using (public.is_superadmin()) with check (public.is_superadmin());

insert into public.app_settings (key, value) values
  ('ramadhan', '{"start_date": "2026-02-19", "hijri_year": "1447", "total_days": 30}'::jsonb),
  ('ai', '{"guest_limit": 5, "guest_window_hours": 24, "history_limit": 12}'::jsonb)
on conflict (key) do nothing;

insert into public.ai_modes (id, label, icon, system_prompt, sort_order) values
  ('ngobrol', 'Ngobrol', 'MessageCircle', 'Jadilah teman ngobrol yang empatik. Dengarkan dulu, kemudian beri dukungan spiritual yang ringan dan tidak menghakimi.', 1),
  ('doa', 'Cari Doa', 'Heart', 'Berikan doa Arab, latin, arti, dan sumber jika tersedia. Utamakan lafaz yang lazim di Indonesia.', 2),
  ('surah', 'Cari Surah', 'BookOpen', 'Jelaskan Al-Quran dengan ringkas. Untuk surah panjang, tanyakan rentang ayat atau tema terlebih dahulu.', 3),
  ('fiqih', 'Tanya Fiqih', 'Scale', 'Jelaskan hukum, dalil, penjelasan, dan perbedaan pendapat dengan adil. Ini referensi awal, bukan fatwa.', 4),
  ('hadits', 'Cari Hadits', 'ScrollText', 'Sebutkan perawi dan derajat hadits bila yakin. Jangan mengarang sumber atau nomor hadits.', 5)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 5. RIWAYAT CHAT AI & KUOTA
-- -----------------------------------------------------------------------------
create table if not exists public.ai_conversations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  title       text,
  mode        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists ai_conversations_user_idx
  on public.ai_conversations (user_id, updated_at desc);

create table if not exists public.ai_messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.ai_conversations (id) on delete cascade,
  role             text not null check (role in ('user', 'assistant')),
  content          text not null,
  created_at       timestamptz not null default now()
);

create index if not exists ai_messages_conv_idx
  on public.ai_messages (conversation_id, created_at);

alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;

drop policy if exists "ai_conv_own" on public.ai_conversations;
create policy "ai_conv_own" on public.ai_conversations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "ai_msg_own" on public.ai_messages;
create policy "ai_msg_own" on public.ai_messages
  for all using (
    exists (
      select 1 from public.ai_conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.ai_conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  );

-- Pencatatan pemakaian AI untuk tamu (hanya diakses server via service role)
create table if not exists public.ai_usage (
  id          bigint generated always as identity primary key,
  subject     text not null,             -- guest:<hash>
  created_at  timestamptz not null default now()
);

create index if not exists ai_usage_subject_idx
  on public.ai_usage (subject, created_at desc);

alter table public.ai_usage enable row level security;
-- Sengaja tanpa policy: hanya service role yang bisa baca/tulis.

-- -----------------------------------------------------------------------------
-- 6. TELEGRAM LINK (pengganti penyimpanan in-memory)
-- -----------------------------------------------------------------------------
create table if not exists public.telegram_links (
  code        text primary key,
  chat_id     text,
  username    text,
  updated_at  timestamptz not null default now()
);

alter table public.telegram_links enable row level security;
-- Tanpa policy: hanya diakses server via service role.

-- -----------------------------------------------------------------------------
-- 7. JADIKAN DIRI SENDIRI SUPERADMIN (jalankan manual setelah daftar)
-- -----------------------------------------------------------------------------
-- update public.profiles set role = 'superadmin' where email = 'email-kamu@contoh.com';
