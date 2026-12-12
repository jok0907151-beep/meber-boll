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

create policy pdpa_own_read on pdpa_consents
  for select using (user_id = auth.uid() or is_staff());

create policy pdpa_own_insert on pdpa_consents
  for insert with check (user_id = auth.uid());
