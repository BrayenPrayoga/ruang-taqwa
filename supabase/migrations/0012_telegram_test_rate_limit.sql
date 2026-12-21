-- Batasi pesan tes per tujuan secara atomik untuk seluruh instance aplikasi.
create table if not exists public.telegram_test_limits (
  chat_id text primary key,
  last_attempt_at timestamptz not null
);
alter table public.telegram_test_limits enable row level security;
revoke all on public.telegram_test_limits from public, anon, authenticated;
grant select, insert, update on public.telegram_test_limits to service_role;

create or replace function public.claim_telegram_test(p_chat_id text)
returns boolean language plpgsql security invoker set search_path = public as $$
declare allowed boolean;
begin
  if p_chat_id is null or p_chat_id = '' then return false; end if;
  insert into public.telegram_test_limits (chat_id, last_attempt_at)
  values (p_chat_id, clock_timestamp())
  on conflict (chat_id) do update set last_attempt_at = excluded.last_attempt_at
    where telegram_test_limits.last_attempt_at <= excluded.last_attempt_at - interval '1 minute'
  returning true into allowed;
  return coalesce(allowed, false);
end;
$$;
revoke all on function public.claim_telegram_test(text) from public, anon, authenticated;
grant execute on function public.claim_telegram_test(text) to service_role;
