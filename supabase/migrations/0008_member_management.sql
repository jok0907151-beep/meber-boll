-- 0008: ขยายข้อมูลสมาชิกให้ละเอียด พร้อมสถานะเปิด/ปิด (is_active) และจัดการสถานะแพ็กเกจ

alter table profiles
  add column if not exists member_code text unique,
  add column if not exists nickname text,
  add column if not exists email text,
  add column if not exists position text,
  add column if not exists emergency_phone text,
  add column if not exists medical_note text,
  add column if not exists is_active boolean not null default true;

create index if not exists idx_profiles_is_active on profiles(is_active);
create index if not exists idx_profiles_age_group on profiles(age_group);

-- อัปเดต handle_new_user ให้เก็บ email ด้วย และกำหนด search_path = public
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name, phone, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), new.phone, new.email);
  return new;
end $$;

-- ปรับ constraint ของ memberships.status ให้รองรับ active, expired, suspended
alter table memberships drop constraint if exists memberships_status_check;
alter table memberships add constraint memberships_status_check
  check (status in ('active', 'expired', 'suspended'));
