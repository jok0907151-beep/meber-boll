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
create policy line_link_own_select on line_link_codes for select using (member_id = auth.uid());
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
