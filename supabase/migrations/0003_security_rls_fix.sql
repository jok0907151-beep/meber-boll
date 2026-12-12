-- 0003: อุดช่องโหว่ RLS, เพิ่ม helper roles กลาง และป้องกันการ approve ซ้ำ

create or replace function is_owner()
returns boolean language sql stable security definer as $$
  select exists(select 1 from profiles where id = auth.uid() and role = 'owner')
$$;

create or replace function is_club_staff()
returns boolean language sql stable security definer as $$
  select exists(select 1 from profiles where id = auth.uid() and role in ('owner', 'finance', 'coach'))
$$;

-- ป้องกัน member ยกระดับสิทธิ์ role ของตัวเองผ่าน update profiles
create or replace function prevent_role_escalation()
returns trigger language plpgsql security definer as $$
begin
  if new.role is distinct from old.role then
    if auth.uid() is not null and not is_owner() then
      raise exception 'forbidden: only owner can change role';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_prevent_role_escalation on profiles;
create trigger trg_prevent_role_escalation
  before update on profiles
  for each row execute function prevent_role_escalation();

-- ป้องกันการอนุมัติซ้ำซ้อนบน invoice เดียวกัน
create unique index if not exists uq_payments_approved_invoice
  on payments(invoice_id)
  where status = 'approved';

-- จำกัดขนาดไฟล์ 5MB และอนุญาตเฉพาะไฟล์ภาพสำหรับ bucket slips
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'slips';
