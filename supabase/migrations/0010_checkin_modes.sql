-- 0010: เพิ่ม PIN เช็กชื่อแท็บเล็ตสนาม และสวิตช์เปิด/ปิดโหมดเช็กชื่อ & เก็บเงินหน้าสนาม

alter table profiles
  add column if not exists checkin_pin text;

insert into settings(key, value) values
  ('coach_field_pay_enabled', 'true'),
  ('kiosk_enabled', 'true'),
  ('self_checkin_enabled', 'true')
on conflict (key) do nothing;
