-- 0007: PWA Push, WebAuthn Passkey, Parent Mode, Events, Attendance, Announcements

alter table profiles
  add column if not exists parent_id uuid references profiles(id) on delete set null,
  add column if not exists avatar_url text,
  add column if not exists jersey_number text,
  add column if not exists updated_at timestamptz default now();

alter table packages
  add column if not exists description text,
  add column if not exists target_age_group text;

insert into settings(key, value) values
  ('age_groups', '["U8","U10","U12","U14","U16","U18","Open","Veteran"]')
on conflict (key) do nothing;

create table if not exists webauthn_credentials (
  id text primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  public_key bytea not null,
  counter bigint not null default 0,
  transports text[],
  device_name text,
  created_at timestamptz default now(),
  last_used_at timestamptz
);

create table if not exists webauthn_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  challenge text not null,
  type text not null check (type in ('registration', 'authentication', 'reauth')),
  expires_at timestamptz not null default (now() + interval '5 minutes')
);

create table if not exists push_subscriptions (
  id bigserial primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz default now()
);

create table if not exists events (
  id serial primary key,
  type text not null check (type in ('training', 'match')),
  title text not null,
  description text,
  start_at timestamptz not null,
  end_at timestamptz,
  location text not null default 'สนามคลองเรียน 2',
  age_group text,
  created_by uuid references profiles(id),
  created_at timestamptz default now()
);

create table if not exists attendance (
  id bigserial primary key,
  event_id int not null references events(id) on delete cascade,
  member_id uuid not null references profiles(id) on delete cascade,
  status text not null default 'present' check (status in ('present', 'late')),
  checked_by uuid references profiles(id),
  checked_at timestamptz default now(),
  unique (event_id, member_id)
);

create table if not exists announcements (
  id serial primary key,
  title text not null,
  body text not null,
  target_group text not null default 'all',
  pinned boolean not null default false,
  published_at timestamptz not null default now(),
  created_by uuid references profiles(id)
);

-- Helper ตรวจสิทธิ์ผู้ปกครอง (ใช้ร่วมกับ is_club_staff จาก 0003)
create or replace function is_parent_of(target_id uuid)
returns boolean language sql stable security definer as $$
  select exists(select 1 from profiles where id = target_id and parent_id = auth.uid())
$$;

-- อัปเดต RLS รองรับผู้ปกครองและโค้ช
drop policy if exists own_profile on profiles;
create policy own_profile on profiles for select
  using (id = auth.uid() or is_parent_of(id) or is_club_staff());

drop policy if exists upd_profile on profiles;
create policy upd_profile on profiles for update
  using (id = auth.uid() or is_parent_of(id) or is_staff());

drop policy if exists mem_read on memberships;
create policy mem_read on memberships for select
  using (member_id = auth.uid() or is_parent_of(member_id) or is_club_staff());

drop policy if exists inv_read on invoices;
create policy inv_read on invoices for select
  using (member_id = auth.uid() or is_parent_of(member_id) or is_staff());

drop policy if exists pay_read on payments;
create policy pay_read on payments for select
  using (
    is_staff() or exists(
      select 1 from invoices i where i.id = invoice_id and (i.member_id = auth.uid() or is_parent_of(i.member_id))
    )
  );

drop policy if exists pay_insert on payments;
create policy pay_insert on payments for insert
  with check (
    method = 'slip' and status = 'pending' and exists(
      select 1 from invoices i where i.id = invoice_id and (i.member_id = auth.uid() or is_parent_of(i.member_id))
    )
  );

alter table webauthn_credentials enable row level security;
alter table webauthn_challenges enable row level security;
alter table push_subscriptions enable row level security;
alter table events enable row level security;
alter table attendance enable row level security;
alter table announcements enable row level security;

create policy wa_cred_own on webauthn_credentials for all using (user_id = auth.uid());
create policy push_own on push_subscriptions for all using (user_id = auth.uid());
create policy events_read on events for select to authenticated using (true);
create policy events_staff on events for all using (is_club_staff());
create policy att_read on attendance for select
  using (member_id = auth.uid() or is_parent_of(member_id) or is_club_staff());
create policy att_staff on attendance for all using (is_club_staff());
create policy ann_read on announcements for select to authenticated using (true);
create policy ann_staff on announcements for all using (is_club_staff());
