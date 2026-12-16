create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;
set search_path = public, extensions;

create table public.hosts (
  id uuid primary key references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  display_name text not null check (length(btrim(display_name)) between 1 and 80),
  time_zone text not null,
  appointment_title text not null check (length(btrim(appointment_title)) between 1 and 120),
  duration_minutes integer not null check (duration_minutes between 5 and 480),
  meeting_instructions text not null check (length(btrim(meeting_instructions)) between 1 and 2000),
  published boolean not null default false
);

create table public.weekly_windows (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.hosts(id) on delete cascade,
  iso_weekday smallint not null check (iso_weekday between 1 and 7),
  local_start time not null,
  local_end time not null check (local_start < local_end),
  unique (host_id, iso_weekday, local_start, local_end)
);

create table public.time_blocks (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.hosts(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (starts_at < ends_at),
  label text not null default ''
);
create index time_blocks_host_start on public.time_blocks (host_id, starts_at);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.hosts(id) on delete cascade,
  request_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (starts_at < ends_at),
  guest_name text not null check (length(btrim(guest_name)) between 1 and 120),
  guest_email text not null check (length(btrim(guest_email)) between 1 and 254),
  guest_time_zone text not null,
  host_time_zone text not null,
  appointment_title text not null,
  meeting_instructions text not null,
  status text not null default 'confirmed' check (status in ('confirmed', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (host_id, request_id),
  constraint confirmed_appointments_do_not_overlap exclude using gist (
    host_id with =, tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status = 'confirmed')
);
create index appointments_host_start on public.appointments (host_id, starts_at);

create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  event text not null check (event in ('guest_confirmation', 'host_notification', 'guest_cancellation')),
  recipient text not null check (length(btrim(recipient)) between 1 and 254),
  payload jsonb not null,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'sent', 'failed', 'needs_review')),
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  first_attempt_at timestamptz,
  leased_until timestamptz,
  provider_message_id text,
  last_error text,
  unique (appointment_id, event, recipient)
);
create index outbox_ready on public.email_outbox (next_attempt_at)
  where status in ('pending', 'processing');

alter table public.hosts enable row level security;
alter table public.weekly_windows enable row level security;
alter table public.time_blocks enable row level security;
alter table public.appointments enable row level security;
alter table public.email_outbox enable row level security;

revoke all on public.hosts, public.weekly_windows, public.time_blocks, public.appointments, public.email_outbox
  from public, anon, authenticated;
grant select on public.hosts, public.weekly_windows, public.time_blocks, public.appointments to authenticated;
grant select, insert, update, delete
  on public.hosts, public.weekly_windows, public.time_blocks, public.appointments, public.email_outbox to service_role;

create policy host_own_profile on public.hosts for select to authenticated using ((select auth.uid()) = id);
create policy host_own_weekly_windows on public.weekly_windows for select to authenticated using ((select auth.uid()) = host_id);
create policy host_own_time_blocks on public.time_blocks for select to authenticated using ((select auth.uid()) = host_id);
create policy host_own_appointments on public.appointments for select to authenticated using ((select auth.uid()) = host_id);

reset search_path;
