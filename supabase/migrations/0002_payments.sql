-- เฟส 2: ที่เก็บสลิป + ฟังก์ชันยืนยัน/ปฏิเสธ/รับเงินสด (ทำงานแบบ atomic)
insert into storage.buckets (id, name, public) values ('slips','slips', false) on conflict do nothing;
create policy slip_upload on storage.objects for insert to authenticated
  with check (bucket_id='slips' and (storage.foldername(name))[1] = auth.uid()::text);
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
