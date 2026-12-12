-- 0009: ระบบสายรหัส (พี่รหัส - น้องรหัส) เรียงตามอายุจากบนลงล่าง

alter table profiles
  add column if not exists mentor_id uuid references profiles(id) on delete set null;

create index if not exists idx_profiles_mentor_id on profiles(mentor_id);
