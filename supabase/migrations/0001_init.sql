-- ระบบสมาชิกฟุตบอล คลองเรียน 2 : โครงฐานข้อมูลเริ่มต้น
create type user_role as enum ('owner','finance','coach','member');
create type pay_method as enum ('slip','cash','auto');
create type pay_status as enum ('pending','approved','rejected');

create table profiles (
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

create table packages (
  id serial primary key,
  name text not null,
  price numeric(10,2) not null,
  duration_days int not null,
  active boolean default true
);
insert into packages(name,price,duration_days) values
 ('รายครั้ง',50,1),('รายเดือน',300,30),('รายปี',3000,365),('ครอบครัว/เยาวชน',500,30);

create table memberships (
  id serial primary key,
  member_id uuid references profiles on delete cascade,
  package_id int references packages,
  start_date date not null,
  end_date date not null,
  status text default 'active'
);

create table invoices (
  id serial primary key,
  member_id uuid references profiles on delete cascade,
  package_id int references packages,
  amount numeric(10,2) not null,
  unique_amount numeric(10,2) not null,
  due_date date,
  status text default 'unpaid',
  created_at timestamptz default now()
);

create table payments (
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

create table bank_incoming ( -- v2 (ปิดสวิตช์)
  id serial primary key, raw_text text, amount numeric(10,2),
  transferred_at timestamptz, sender_name text, matched_payment_id int references payments
);

create table wallets (id serial primary key, name text, type text check (type in ('cash','bank')), balance numeric(12,2) default 0);
insert into wallets(name,type) values ('เงินสดชมรม','cash'),('บัญชีธนาคาร','bank');

create table categories (id serial primary key, name text, type text check (type in ('income','expense')));
insert into categories(name,type) values
 ('ค่าสมาชิก','income'),('สปอนเซอร์','income'),('ขายเสื้อ','income'),
 ('ค่าสนาม','expense'),('อุปกรณ์','expense'),('ค่าโค้ช','expense'),('ค่าแข่ง','expense'),('น้ำ/อาหาร','expense');

create table transactions (
  id serial primary key,
  wallet_id int references wallets,
  type text check (type in ('income','expense','transfer')),
  category_id int references categories,
  amount numeric(12,2) not null,
  receipt_url text, ref_payment_id int references payments, note text,
  created_by uuid references profiles, created_at timestamptz default now()
);

create table audit_logs (id bigserial primary key, actor_id uuid, action text, entity text, entity_id text, before jsonb, after jsonb, at timestamptz default now());
create table settings (key text primary key, value jsonb);
insert into settings values ('promptpay_id','"0000000000"'),('auto_match_enabled','false');

-- อัปเดตยอดกระเป๋าเงินผ่าน trigger เท่านั้น
create function apply_tx() returns trigger language plpgsql as $$
begin
  update wallets set balance = balance + case when new.type='income' then new.amount else -new.amount end
  where id = new.wallet_id;
  return new;
end $$;
create trigger trg_apply_tx after insert on transactions for each row execute function apply_tx();

-- สร้าง profile อัตโนมัติเมื่อสมัคร
create function handle_new_user() returns trigger language plpgsql security definer as $$
begin insert into profiles(id, full_name, phone) values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.phone); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- RLS
create function is_staff() returns boolean language sql stable security definer as $$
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

create policy own_profile on profiles for select using (id=auth.uid() or is_staff());
create policy upd_profile on profiles for update using (id=auth.uid() or is_staff());
create policy pkg_read on packages for select using (true);
create policy pkg_staff on packages for all using (is_staff());
create policy mem_read on memberships for select using (member_id=auth.uid() or is_staff());
create policy mem_staff on memberships for all using (is_staff());
create policy inv_read on invoices for select using (member_id=auth.uid() or is_staff());
create policy inv_staff on invoices for all using (is_staff());
create policy pay_read on payments for select using (is_staff() or exists(select 1 from invoices i where i.id=invoice_id and i.member_id=auth.uid()));
create policy pay_insert on payments for insert with check (method='slip' and status='pending' and exists(select 1 from invoices i where i.id=invoice_id and i.member_id=auth.uid()));
create policy pay_staff on payments for update using (is_staff());
create policy fin_w on wallets for all using (is_staff());
create policy fin_t on transactions for all using (is_staff());
create policy fin_c on categories for all using (is_staff());
create policy fin_a on audit_logs for select using (is_staff());
create policy set_read on settings for select using (true);
create policy set_staff on settings for all using (is_staff());
create policy bank_staff on bank_incoming for all using (is_staff());
