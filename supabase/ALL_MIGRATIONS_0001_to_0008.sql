-- === 0001_init.sql ===
-- ระบบสมาชิกฟุตบอล คลองเรียน 2 : โครงฐานข้อมูลเริ่มต้น
do $$ begin create type user_role as enum ('owner','finance','coach','member'); exception when duplicate_object then null; end $$;
do $$ begin create type pay_method as enum ('slip','cash','auto'); exception when duplicate_object then null; end $$;
do $$ begin create type pay_status as enum ('pending','approved','rejected'); exception when duplicate_object then null; end $$;

create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  role user_role not null default 'member',
  full_name text not null default '',
  phone text,
  bank_account_name text,
  birth_date date,
  age_group text,
  parent_name text,
  created_at timestamptz default now()
);

create table if not exists packages (
  id serial primary key,
  name text not null,
  price numeric(10,2) not null,
  duration_days int not null,
  active boolean default true
);
insert into packages(name,price,duration_days) values
 ('รายครั้ง',50,1),('รายเดือน',300,30),('รายปี',3000,365),('ครอบครัว/เยาวชน',500,30) on conflict do nothing;

create table if not exists memberships (
  id serial primary key,
  member_id uuid references profiles on delete cascade,
  package_id int references packages,
  start_date date not null,
  end_date date not null,
  status text default 'active'
);

create table if not exists invoices (
  id serial primary key,
  member_id uuid references profiles on delete cascade,
  package_id int references packages,
  amount numeric(10,2) not null,
  unique_amount numeric(10,2) not null,
  due_date date,
  status text default 'unpaid',
  created_at timestamptz default now()
);

create table if not exists payments (
  id serial primary key,
  invoice_id int references invoices on delete cascade,
  method pay_method not null,
  amount numeric(10,2) not null,
  slip_url text,
  slip_hash text unique,
  slip_ref text unique,
  match_score int default 0,
  status pay_status default 'pending',
  reviewed_by uuid references profiles,
  reviewed_at timestamptz,
  reject_reason text,
  created_at timestamptz default now()
);

create table if not exists bank_incoming ( -- v2 (ปิดสวิตช์)
  id serial primary key, raw_text text, amount numeric(10,2),
  transferred_at timestamptz, sender_name text, matched_payment_id int references payments
);

create table if not exists wallets (id serial primary key, name text, type text check (type in ('cash','bank')), balance numeric(12,2) default 0);
insert into wallets(name,type) values ('เงินสดชมรม','cash'),('บัญชีธนาคาร','bank') on conflict do nothing;

create table if not exists categories (id serial primary key, name text, type text check (type in ('income','expense')));
insert into categories(name,type) values
 ('ค่าสมาชิก','income'),('สปอนเซอร์','income'),('ขายเสื้อ','income'),
 ('ค่าสนาม','expense'),('อุปกรณ์','expense'),('ค่าโค้ช','expense'),('ค่าแข่ง','expense'),('น้ำ/อาหาร','expense') on conflict do nothing;

create table if not exists transactions (
  id serial primary key,
  wallet_id int references wallets,
  type text check (type in ('income','expense','transfer')),
  category_id int references categories,
  amount numeric(12,2) not null,
  receipt_url text, ref_payment_id int references payments, note text,
  created_by uuid references profiles, created_at timestamptz default now()
);

create table if not exists audit_logs (id bigserial primary key, actor_id uuid, action text, entity text, entity_id text, before jsonb, after jsonb, at timestamptz default now());
create table if not exists settings (key text primary key, value jsonb);
insert into settings values ('promptpay_id','"0000000000"'),('auto_match_enabled','false') on conflict (key) do nothing;

-- อัปเดตยอดกระเป๋าเงินผ่าน trigger เท่านั้น
create or replace function apply_tx() returns trigger language plpgsql as $$
begin
  update wallets set balance = balance + case when new.type='income' then new.amount else -new.amount end
  where id = new.wallet_id;
  return new;
end $$;
drop trigger if exists trg_apply_tx on transactions;
create trigger trg_apply_tx after insert on transactions for each row execute function apply_tx();

-- สร้าง profile อัตโนมัติเมื่อสมัคร
create or replace function handle_new_user() returns trigger language plpgsql security definer as $$
begin insert into profiles(id, full_name, phone) values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.phone); return new; end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- RLS
create or replace function is_staff() returns boolean language sql stable security definer as $$
  select exists(select 1 from profiles where id=auth.uid() and role in ('owner','finance')) $$;

alter table profiles enable row level security;
alter table memberships enable row level security;
alter table invoices enable row level security;
alter table payments enable row level security;
alter table packages enable row level security;
alter table wallets enable row level security;
alter table transactions enable row level security;
alter table categories enable row level security;
alter table audit_logs enable row level security;
alter table settings enable row level security;
alter table bank_incoming enable row level security;

drop policy if exists own_profile on profiles;
create policy own_profile on profiles for select using (id=auth.uid() or is_staff());
drop policy if exists upd_profile on profiles;
create policy upd_profile on profiles for update using (id=auth.uid() or is_staff());
drop policy if exists pkg_read on packages;
create policy pkg_read on packages for select using (true);
drop policy if exists pkg_staff on packages;
create policy pkg_staff on packages for all using (is_staff());
drop policy if exists mem_read on memberships;
create policy mem_read on memberships for select using (member_id=auth.uid() or is_staff());
drop policy if exists mem_staff on memberships;
create policy mem_staff on memberships for all using (is_staff());
drop policy if exists inv_read on invoices;
create policy inv_read on invoices for select using (member_id=auth.uid() or is_staff());
drop policy if exists inv_staff on invoices;
create policy inv_staff on invoices for all using (is_staff());
drop policy if exists pay_read on payments;
create policy pay_read on payments for select using (is_staff() or exists(select 1 from invoices i where i.id=invoice_id and i.member_id=auth.uid()));
drop policy if exists pay_insert on payments;
create policy pay_insert on payments for insert with check (method='slip' and status='pending' and exists(select 1 from invoices i where i.id=invoice_id and i.member_id=auth.uid()));
drop policy if exists pay_staff on payments;
create policy pay_staff on payments for update using (is_staff());
drop policy if exists fin_w on wallets;
create policy fin_w on wallets for all using (is_staff());
drop policy if exists fin_t on transactions;
create policy fin_t on transactions for all using (is_staff());
drop policy if exists fin_c on categories;
create policy fin_c on categories for all using (is_staff());
drop policy if exists fin_a on audit_logs;
create policy fin_a on audit_logs for select using (is_staff());
drop policy if exists set_read on settings;
create policy set_read on settings for select using (true);
drop policy if exists set_staff on settings;
create policy set_staff on settings for all using (is_staff());
drop policy if exists bank_staff on bank_incoming;
create policy bank_staff on bank_incoming for all using (is_staff());


-- === 0002_payments.sql ===
-- เฟส 2: ที่เก็บสลิป + ฟังก์ชันยืนยัน/ปฏิเสธ/รับเงินสด (ทำงานแบบ atomic)
insert into storage.buckets (id, name, public) values ('slips','slips', false) on conflict do nothing;
drop policy if exists slip_upload on storage.objects;
create policy slip_upload on storage.objects for insert to authenticated
  with check (bucket_id='slips' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists slip_read on storage.objects;
create policy slip_read on storage.objects for select to authenticated
  using (bucket_id='slips' and ((storage.foldername(name))[1] = auth.uid()::text or is_staff()));

create or replace function approve_payment(p_id int) returns void language plpgsql security definer as $$
declare p payments; inv invoices; pk packages; last_end date; w int;
begin
  if not is_staff() then raise exception 'forbidden'; end if;
  select * into p from payments where id=p_id for update;
  if p.status <> 'pending' then raise exception 'already reviewed'; end if;
  select * into inv from invoices where id=p.invoice_id for update;
  select * into pk from packages where id=inv.package_id;
  update payments set status='approved', reviewed_by=auth.uid(), reviewed_at=now() where id=p_id;
  update invoices set status='paid' where id=inv.id;
  select max(end_date) into last_end from memberships where member_id=inv.member_id;
  insert into memberships(member_id, package_id, start_date, end_date)
    values (inv.member_id, inv.package_id, greatest(coalesce(last_end, current_date), current_date),
            greatest(coalesce(last_end, current_date), current_date) + pk.duration_days);
  select id into w from wallets where type = case when p.method='cash' then 'cash' else 'bank' end order by id limit 1;
  insert into transactions(wallet_id, type, category_id, amount, ref_payment_id, note, created_by)
    values (w, 'income', (select id from categories where name='ค่าสมาชิก'), p.amount, p.id, 'ค่าสมาชิก #'||inv.id, auth.uid());
  insert into audit_logs(actor_id, action, entity, entity_id) values (auth.uid(), 'approve', 'payment', p_id::text);
end $$;

create or replace function reject_payment(p_id int, reason text) returns void language plpgsql security definer as $$
begin
  if not is_staff() then raise exception 'forbidden'; end if;
  update payments set status='rejected', reject_reason=reason, reviewed_by=auth.uid(), reviewed_at=now()
    where id=p_id and status='pending';
  insert into audit_logs(actor_id, action, entity, entity_id, after) values (auth.uid(), 'reject', 'payment', p_id::text, jsonb_build_object('reason', reason));
end $$;

create or replace function record_cash(inv_id int) returns void language plpgsql security definer as $$
declare new_id int;
begin
  if not is_staff() then raise exception 'forbidden'; end if;
  insert into payments(invoice_id, method, amount, match_score)
    select id, 'cash', amount, 100 from invoices where id=inv_id and status='unpaid' returning id into new_id;
  if new_id is null then raise exception 'invoice not payable'; end if;
  perform approve_payment(new_id);
end $$;


-- === 0003_security_rls_fix.sql ===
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
drop trigger if exists trg_prevent_role_escalation on profiles;
create trigger trg_prevent_role_escalation before update on profiles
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


-- === 0004_pdpa_consent.sql ===
-- 0004: ระบบบันทึกความยินยอม PDPA (พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล)

create table if not exists pdpa_consents (
  id bigserial primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  policy_version text not null default '1.0',
  consent_marketing boolean not null default false,
  accepted_at timestamptz not null default now(),
  user_agent text
);

create index if not exists idx_pdpa_consents_user_version
  on pdpa_consents(user_id, policy_version);

alter table pdpa_consents enable row level security;

drop policy if exists pdpa_own_read on pdpa_consents;
create policy pdpa_own_read on pdpa_consents
  for select using (user_id = auth.uid() or is_staff());

drop policy if exists pdpa_own_insert on pdpa_consents;
create policy pdpa_own_insert on pdpa_consents
  for insert with check (user_id = auth.uid());


-- === 0005_finance.sql ===
-- 0005: ระบบการเงิน กระเป๋าเงิน รายรับ-รายจ่าย โอนเงิน ค้างจ่าย และปิดยอดรายวัน

alter table categories
  add column if not exists active boolean not null default true,
  add column if not exists sort_order int not null default 0;

alter table wallets
  add column if not exists active boolean not null default true,
  add column if not exists account_number text,
  add column if not exists updated_at timestamptz default now();

alter table transactions
  add column if not exists occurred_at date not null default current_date,
  add column if not exists transfer_wallet_id int references wallets(id),
  add column if not exists status text not null default 'posted' check (status in ('posted', 'voided')),
  add column if not exists voided_by uuid references profiles(id),
  add column if not exists voided_at timestamptz,
  add column if not exists void_reason text;

create index if not exists idx_transactions_occurred_at on transactions(occurred_at desc);
create index if not exists idx_transactions_wallet_id on transactions(wallet_id);
create index if not exists idx_transactions_type_status on transactions(type, status);

-- อัปเดต apply_tx ให้รองรับ income, expense และ transfer
create or replace function apply_tx() returns trigger language plpgsql as $$
begin
  if new.status <> 'posted' then
    return new;
  end if;
  if new.type = 'income' then
    update wallets set balance = balance + new.amount, updated_at = now() where id = new.wallet_id;
  elsif new.type = 'expense' then
    update wallets set balance = balance - new.amount, updated_at = now() where id = new.wallet_id;
  elsif new.type = 'transfer' then
    if new.transfer_wallet_id is null or new.transfer_wallet_id = new.wallet_id then
      raise exception 'invalid transfer_wallet_id';
    end if;
    update wallets set balance = balance - new.amount, updated_at = now() where id = new.wallet_id;
    update wallets set balance = balance + new.amount, updated_at = now() where id = new.transfer_wallet_id;
  end if;
  return new;
end $$;

-- กลับยอดเมื่อ voided
create or replace function revert_tx_on_void() returns trigger language plpgsql as $$
begin
  if old.status = 'posted' and new.status = 'voided' then
    if new.type = 'income' then
      update wallets set balance = balance - new.amount, updated_at = now() where id = new.wallet_id;
    elsif new.type = 'expense' then
      update wallets set balance = balance + new.amount, updated_at = now() where id = new.wallet_id;
    elsif new.type = 'transfer' then
      update wallets set balance = balance + new.amount, updated_at = now() where id = new.wallet_id;
      update wallets set balance = balance - new.amount, updated_at = now() where id = new.transfer_wallet_id;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_revert_tx_on_void on transactions;
drop trigger if exists trg_revert_tx_on_void on transactions;
create trigger trg_revert_tx_on_void after update of status on transactions
  for each row execute function revert_tx_on_void();

-- ปรับปรุง invoices รองรับ monthly cron และ overdue
alter table invoices
  add column if not exists billing_month text,
  add column if not exists notes text;

alter table invoices drop constraint if exists invoices_status_check;
alter table invoices add constraint invoices_status_check
  check (status in ('unpaid', 'paid', 'overdue', 'void'));

create unique index if not exists uq_invoices_member_month
  on invoices(member_id, billing_month)
  where billing_month is not null and status <> 'void';

-- เจ้าหนี้/รายจ่ายค้างจ่ายของชมรม
create table if not exists payables (
  id serial primary key,
  vendor_name text not null,
  category_id int references categories(id),
  amount numeric(12,2) not null check (amount > 0),
  due_date date not null,
  status text not null default 'unpaid' check (status in ('unpaid', 'paid', 'void')),
  paid_tx_id int references transactions(id),
  receipt_url text,
  note text,
  created_by uuid references profiles(id),
  created_at timestamptz default now()
);

-- ปิดยอดเงินสดรายวัน
create table if not exists cash_closes (
  id serial primary key,
  wallet_id int not null references wallets(id),
  close_date date not null,
  expected_balance numeric(12,2) not null,
  actual_cash numeric(12,2) not null,
  diff numeric(12,2) generated always as (actual_cash - expected_balance) stored,
  note text,
  closed_by uuid references profiles(id),
  closed_at timestamptz default now(),
  unique (wallet_id, close_date)
);

-- Storage bucket receipts (Private)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

drop policy if exists receipts_staff_insert on storage.objects;
create policy receipts_staff_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and is_staff());
drop policy if exists receipts_staff_select on storage.objects;
create policy receipts_staff_select on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and is_staff());

-- RLS สำหรับตารางการเงินใหม่
alter table payables enable row level security;
alter table cash_closes enable row level security;
drop policy if exists fin_payables on payables;
create policy fin_payables on payables for all using (is_staff());
drop policy if exists fin_cash_closes on cash_closes;
create policy fin_cash_closes on cash_closes for all using (is_staff());

-- ห้ามลบ transactions โดยตรง (ใช้ void_transaction เท่านั้น)
drop policy if exists fin_t on transactions;
drop policy if exists fin_t_select on transactions;
create policy fin_t_select on transactions for select using (is_staff());
drop policy if exists fin_t_insert on transactions;
create policy fin_t_insert on transactions for insert with check (is_staff());
drop policy if exists fin_t_update on transactions;
create policy fin_t_update on transactions for update using (is_staff());

-- RPC Functions (Atomic + Audit Log)
create or replace function transfer_wallet(
  from_id int, to_id int, amt numeric, tx_note text, tx_date date default current_date
) returns int language plpgsql security definer as $$
declare tx_id int;
begin
  if not is_staff() then raise exception 'forbidden'; end if;
  if amt <= 0 or from_id = to_id then raise exception 'invalid transfer'; end if;
  insert into transactions(wallet_id, transfer_wallet_id, type, amount, note, occurred_at, created_by)
    values (from_id, to_id, 'transfer', amt, tx_note, tx_date, auth.uid())
    returning id into tx_id;
  insert into audit_logs(actor_id, action, entity, entity_id, after)
    values (auth.uid(), 'transfer', 'transaction', tx_id::text, jsonb_build_object('from', from_id, 'to', to_id, 'amount', amt));
  return tx_id;
end $$;

create or replace function create_transaction(
  w_id int, tx_type text, cat_id int, amt numeric, tx_note text, r_url text, tx_date date default current_date
) returns int language plpgsql security definer as $$
declare tx_id int;
begin
  if not is_staff() then raise exception 'forbidden'; end if;
  if amt <= 0 or tx_type not in ('income', 'expense') then raise exception 'invalid transaction'; end if;
  insert into transactions(wallet_id, type, category_id, amount, note, receipt_url, occurred_at, created_by)
    values (w_id, tx_type, cat_id, amt, tx_note, r_url, tx_date, auth.uid())
    returning id into tx_id;
  insert into audit_logs(actor_id, action, entity, entity_id, after)
    values (auth.uid(), 'create', 'transaction', tx_id::text, jsonb_build_object('type', tx_type, 'amount', amt, 'wallet_id', w_id));
  return tx_id;
end $$;

create or replace function void_transaction(tx_id int, reason text) returns void language plpgsql security definer as $$
declare t transactions;
begin
  if not is_staff() then raise exception 'forbidden'; end if;
  if coalesce(trim(reason), '') = '' then raise exception 'void reason required'; end if;
  select * into t from transactions where id = tx_id for update;
  if t.id is null then raise exception 'not found'; end if;
  if t.status = 'voided' then raise exception 'already voided'; end if;
  update transactions
    set status = 'voided', voided_by = auth.uid(), voided_at = now(), void_reason = reason
    where id = tx_id;
  insert into audit_logs(actor_id, action, entity, entity_id, before, after)
    values (auth.uid(), 'void', 'transaction', tx_id::text, jsonb_build_object('status', 'posted', 'amount', t.amount), jsonb_build_object('status', 'voided', 'reason', reason));
end $$;

create or replace function pay_payable(p_id int, w_id int, r_url text default null) returns int language plpgsql security definer as $$
declare p payables; tx_id int;
begin
  if not is_staff() then raise exception 'forbidden'; end if;
  select * into p from payables where id = p_id for update;
  if p.id is null or p.status <> 'unpaid' then raise exception 'payable not unpaid'; end if;
  insert into transactions(wallet_id, type, category_id, amount, receipt_url, note, occurred_at, created_by)
    values (w_id, 'expense', p.category_id, p.amount, coalesce(r_url, p.receipt_url), 'ชำระเจ้าหนี้: ' || p.vendor_name, current_date, auth.uid())
    returning id into tx_id;
  update payables set status = 'paid', paid_tx_id = tx_id, receipt_url = coalesce(r_url, receipt_url) where id = p_id;
  insert into audit_logs(actor_id, action, entity, entity_id, after)
    values (auth.uid(), 'pay', 'payable', p_id::text, jsonb_build_object('tx_id', tx_id, 'amount', p.amount));
  return tx_id;
end $$;

create or replace function close_daily_cash(w_id int, c_date date, actual numeric, c_note text) returns int language plpgsql security definer as $$
declare exp_bal numeric; cid int;
begin
  if not is_staff() then raise exception 'forbidden'; end if;
  select balance into exp_bal from wallets where id = w_id and type = 'cash';
  if exp_bal is null then raise exception 'cash wallet not found'; end if;
  insert into cash_closes(wallet_id, close_date, expected_balance, actual_cash, note, closed_by)
    values (w_id, c_date, exp_bal, actual, c_note, auth.uid())
    returning id into cid;
  insert into audit_logs(actor_id, action, entity, entity_id, after)
    values (auth.uid(), 'close_cash', 'cash_close', cid::text, jsonb_build_object('expected', exp_bal, 'actual', actual));
  return cid;
end $$;

create or replace function mark_overdue_invoices() returns int language plpgsql security definer as $$
declare cnt int;
begin
  update invoices set status = 'overdue' where status = 'unpaid' and due_date < current_date;
  get diagnostics cnt = row_count;
  return cnt;
end $$;

-- อัปเดต record_cash ให้รับบิลสถานะ overdue ได้ด้วย
create or replace function record_cash(inv_id int) returns void language plpgsql security definer as $$
declare new_id int;
begin
  if not is_staff() then raise exception 'forbidden'; end if;
  insert into payments(invoice_id, method, amount, match_score)
    select id, 'cash', unique_amount, 100 from invoices where id = inv_id and status in ('unpaid', 'overdue')
    returning id into new_id;
  if new_id is null then raise exception 'invoice not payable'; end if;
  perform approve_payment(new_id);
end $$;


-- === 0006_line_and_auto_match.sql ===
-- 0006: LINE OA, Notification Logs, Link Codes และ Payment v2 Auto-Match

alter table profiles
  add column if not exists line_user_id text unique,
  add column if not exists line_linked_at timestamptz,
  add column if not exists line_display_name text;

create table if not exists line_link_codes (
  code text primary key,
  member_id uuid not null references profiles(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz default now()
);

alter table line_link_codes enable row level security;
drop policy if exists line_link_own_select on line_link_codes;
create policy line_link_own_select on line_link_codes for select using (member_id = auth.uid());
drop policy if exists line_link_own_insert on line_link_codes;
create policy line_link_own_insert on line_link_codes for insert with check (member_id = auth.uid());

create table if not exists line_notifications (
  id bigserial primary key,
  member_id uuid references profiles(id) on delete set null,
  line_user_id text,
  type text not null,
  ref_key text unique,
  status text not null default 'sent' check (status in ('sent', 'failed', 'skipped')),
  error_message text,
  created_at timestamptz default now()
);

alter table line_notifications enable row level security;
drop policy if exists line_notif_staff on line_notifications;
create policy line_notif_staff on line_notifications for select using (is_staff());

alter table bank_incoming
  add column if not exists bank_code text,
  add column if not exists source_user_id text,
  add column if not exists parse_status text default 'pending'
    check (parse_status in ('pending', 'matched', 'unmatched', 'ambiguous', 'dismissed')),
  add column if not exists created_at timestamptz default now();

insert into settings(key, value) values
  ('line_bank_feed_sources', '[]')
on conflict (key) do nothing;

-- Payment v2 Atomic Auto-Approve RPC (เฉพาะ service_role เท่านั้น)
create or replace function auto_approve_invoice(
  inv_id int,
  bank_in_id int,
  p_amount numeric,
  p_ref text default null
) returns int language plpgsql security definer as $$
declare
  inv invoices;
  bi bank_incoming;
  pk packages;
  last_end date;
  w int;
  new_pay_id int;
begin
  select * into inv from invoices where id = inv_id and status in ('unpaid', 'overdue') for update;
  if inv.id is null then raise exception 'invoice not payable'; end if;

  select * into bi from bank_incoming where id = bank_in_id and matched_payment_id is null for update;
  if bi.id is null then raise exception 'bank_incoming already matched'; end if;

  select * into pk from packages where id = inv.package_id;

  insert into payments(invoice_id, method, amount, slip_ref, match_score, status, reviewed_at)
    values (inv.id, 'auto', p_amount, p_ref, 100, 'approved', now())
    returning id into new_pay_id;

  update invoices set status = 'paid' where id = inv.id;

  select max(end_date) into last_end from memberships where member_id = inv.member_id;
  insert into memberships(member_id, package_id, start_date, end_date)
    values (
      inv.member_id,
      inv.package_id,
      greatest(coalesce(last_end, current_date), current_date),
      greatest(coalesce(last_end, current_date), current_date) + pk.duration_days
    );

  select id into w from wallets where type = 'bank' order by id limit 1;
  insert into transactions(wallet_id, type, category_id, amount, ref_payment_id, note)
    values (w, 'income', (select id from categories where name = 'ค่าสมาชิก' limit 1), p_amount, new_pay_id, 'Auto-Match บิล #' || inv.id);

  update bank_incoming set matched_payment_id = new_pay_id, parse_status = 'matched' where id = bank_in_id;

  insert into audit_logs(actor_id, action, entity, entity_id, after)
    values (null, 'auto_approve', 'payment', new_pay_id::text, jsonb_build_object('invoice_id', inv.id, 'bank_in_id', bank_in_id, 'amount', p_amount));

  return new_pay_id;
end $$;

revoke all on function auto_approve_invoice(int, int, numeric, text) from public, anon, authenticated;
grant execute on function auto_approve_invoice(int, int, numeric, text) to service_role;


-- === 0007_app_member_features.sql ===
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
drop policy if exists own_profile on profiles;
create policy own_profile on profiles for select
  using (id = auth.uid() or is_parent_of(id) or is_club_staff());

drop policy if exists upd_profile on profiles;
drop policy if exists upd_profile on profiles;
create policy upd_profile on profiles for update
  using (id = auth.uid() or is_parent_of(id) or is_staff());

drop policy if exists mem_read on memberships;
drop policy if exists mem_read on memberships;
create policy mem_read on memberships for select
  using (member_id = auth.uid() or is_parent_of(member_id) or is_club_staff());

drop policy if exists inv_read on invoices;
drop policy if exists inv_read on invoices;
create policy inv_read on invoices for select
  using (member_id = auth.uid() or is_parent_of(member_id) or is_staff());

drop policy if exists pay_read on payments;
drop policy if exists pay_read on payments;
create policy pay_read on payments for select
  using (
    is_staff() or exists(
      select 1 from invoices i where i.id = invoice_id and (i.member_id = auth.uid() or is_parent_of(i.member_id))
    )
  );

drop policy if exists pay_insert on payments;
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

drop policy if exists wa_cred_own on webauthn_credentials;
create policy wa_cred_own on webauthn_credentials for all using (user_id = auth.uid());
drop policy if exists push_own on push_subscriptions;
create policy push_own on push_subscriptions for all using (user_id = auth.uid());
drop policy if exists events_read on events;
create policy events_read on events for select to authenticated using (true);
drop policy if exists events_staff on events;
create policy events_staff on events for all using (is_club_staff());
drop policy if exists att_read on attendance;
create policy att_read on attendance for select
  using (member_id = auth.uid() or is_parent_of(member_id) or is_club_staff());
drop policy if exists att_staff on attendance;
create policy att_staff on attendance for all using (is_club_staff());
drop policy if exists ann_read on announcements;
create policy ann_read on announcements for select to authenticated using (true);
drop policy if exists ann_staff on announcements;
create policy ann_staff on announcements for all using (is_club_staff());


-- === 0008_member_management.sql ===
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

-- อัปเดต handle_new_user ให้เก็บ email ด้วย
create or replace function handle_new_user() returns trigger language plpgsql security definer as $$
begin
  insert into profiles(id, full_name, phone, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), new.phone, new.email);
  return new;
end $$;

-- ปรับ constraint ของ memberships.status ให้รองรับ active, expired, suspended
alter table memberships drop constraint if exists memberships_status_check;
alter table memberships add constraint memberships_status_check
  check (status in ('active', 'expired', 'suspended'));

-- เปิดสิทธิ์ schema public ให้ Supabase API
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
grant all on all routines in schema public to anon, authenticated, service_role;

