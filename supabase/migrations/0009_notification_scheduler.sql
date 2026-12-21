-- Device registrations and delivery claims are accessible only to the server.
create table if not exists public.notification_devices (
  device_id uuid not null,
  scope text not null,
  user_id uuid references auth.users(id) on delete cascade,
  city text not null,
  active boolean not null default true,
  push_subscription jsonb,
  telegram_chat_id text,
  updated_at timestamptz not null default now(),
  primary key (device_id, scope)
);
alter table public.notification_devices enable row level security;

create table if not exists public.notification_deliveries (
  destination text not null,
  event_key text not null,
  status text not null check (status in ('sending', 'sent', 'failed')),
  updated_at timestamptz not null default now(),
  primary key (destination, event_key)
);
alter table public.notification_deliveries enable row level security;

create or replace function public.claim_notification_delivery(p_destination text, p_event_key text)
returns boolean language plpgsql security invoker set search_path = public as $$
declare claimed boolean;
begin
  insert into notification_deliveries(destination, event_key, status, updated_at)
  values (p_destination, p_event_key, 'sending', now())
  on conflict (destination, event_key) do update set status = 'sending', updated_at = now()
    where notification_deliveries.status = 'failed'
       or (notification_deliveries.status = 'sending' and notification_deliveries.updated_at < now() - interval '2 minutes')
  returning true into claimed;
  return coalesce(claimed, false);
end;
$$;
revoke all on function public.claim_notification_delivery(text, text) from public, anon, authenticated;
grant execute on function public.claim_notification_delivery(text, text) to service_role;
