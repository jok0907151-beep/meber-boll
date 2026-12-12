-- 0015: ขยายข้อมูลสมาชิก (รหัสสมาชิกอัตโนมัติ, ที่อยู่, ชื่อเพจ, ไลน์, กรุ๊ปเลือด, อาชีพ, อื่น ๆ)

alter table profiles
  add column if not exists address text,
  add column if not exists page_name text,
  add column if not exists line_contact_id text,
  add column if not exists blood_type text,
  add column if not exists occupation text,
  add column if not exists other_notes text;

create sequence if not exists member_code_seq start with 10;

create or replace function assign_member_code() returns trigger language plpgsql as $$
begin
  if new.member_code is null or trim(new.member_code) = '' then
    new.member_code := 'KR-' || lpad(nextval('member_code_seq')::text, 4, '0');
  end if;
  return new;
end $$;

drop trigger if exists trg_assign_member_code on profiles;
create trigger trg_assign_member_code
  before insert on profiles
  for each row execute function assign_member_code();

-- กำหนดรหัสสมาชิกให้บัญชีที่ยังไม่มี
update profiles
set member_code = 'KR-' || lpad(nextval('member_code_seq')::text, 4, '0')
where member_code is null or trim(member_code) = '';
