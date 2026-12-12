-- 0013: ป้องกัน approve_payment บนบิลที่ void หรือ paid แล้ว

create or replace function approve_payment(p_id int) returns void language plpgsql security definer as $$
declare p payments; inv invoices; pk packages; last_end date; w int;
begin
  if not is_staff() then raise exception 'forbidden'; end if;
  select * into p from payments where id=p_id for update;
  if p.status <> 'pending' then raise exception 'already reviewed'; end if;
  select * into inv from invoices where id=p.invoice_id for update;
  if inv.status not in ('unpaid', 'overdue') then raise exception 'invoice is not payable (status: %)', inv.status; end if;
  select * into pk from packages where id=inv.package_id;
  update payments set status='approved', reviewed_by=auth.uid(), reviewed_at=now() where id=p_id;
  update invoices set status='paid' where id=inv.id;
  select max(end_date) into last_end from memberships where member_id=inv.member_id and status='active';
  insert into memberships(member_id, package_id, start_date, end_date, status)
    values (inv.member_id, inv.package_id, greatest(coalesce(last_end, current_date), current_date),
            greatest(coalesce(last_end, current_date), current_date) + pk.duration_days, 'active');
  select id into w from wallets where type = case when p.method='cash' then 'cash' else 'bank' end order by id limit 1;
  insert into transactions(wallet_id, type, category_id, amount, ref_payment_id, note, created_by)
    values (w, 'income', (select id from categories where name='ค่าสมาชิก' limit 1), p.amount, p.id, 'ค่าสมาชิก #'||inv.id, auth.uid());
  insert into audit_logs(actor_id, action, entity, entity_id) values (auth.uid(), 'approve', 'payment', p_id::text);
end $$;
