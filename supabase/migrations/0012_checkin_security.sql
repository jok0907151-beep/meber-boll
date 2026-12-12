-- 0012: ระบบป้องกันการแกล้งกันในการเช็กชื่อ (Dynamic QR, รอสมาชิกอนุญาต, หลักฐานรูป/GPS)

alter table attendance
  add column if not exists proof_method text,
  add column if not exists proof_photo_url text,
  add column if not exists confirmed_at timestamptz,
  add column if not exists lat double precision,
  add column if not exists lng double precision;

alter table attendance drop constraint if exists attendance_status_check;
alter table attendance add constraint attendance_status_check
  check (status in ('present', 'late', 'pending_confirm', 'rejected'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attendance-proofs', 'attendance-proofs', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists att_proof_insert on storage.objects;
create policy att_proof_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'attendance-proofs');

drop policy if exists att_proof_select on storage.objects;
create policy att_proof_select on storage.objects for select to authenticated
  using (bucket_id = 'attendance-proofs' and is_club_staff());

insert into settings(key, value) values
  ('require_member_confirm_manual', 'true'),
  ('dynamic_qr_enabled', 'true'),
  ('geofence_enabled', 'false'),
  ('field_lat', '7.0086'),
  ('field_lng', '100.4747'),
  ('field_radius_m', '250')
on conflict (key) do nothing;
