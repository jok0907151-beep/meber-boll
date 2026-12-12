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
create trigger trg_revert_tx_on_void
  after update of status on transactions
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

create policy receipts_staff_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and is_staff());
create policy receipts_staff_select on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and is_staff());

-- RLS สำหรับตารางการเงินใหม่
alter table payables enable row level security;
alter table cash_closes enable row level security;
create policy fin_payables on payables for all using (is_staff());
create policy fin_cash_closes on cash_closes for all using (is_staff());

-- ห้ามลบ transactions โดยตรง (ใช้ void_transaction เท่านั้น)
drop policy if exists fin_t on transactions;
create policy fin_t_select on transactions for select using (is_staff());
create policy fin_t_insert on transactions for insert with check (is_staff());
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
