-- 0014: คลังรูป & วิดีโอกิจกรรม, ติดตามความจุ และเชื่อมต่อ Google Drive ฟรี (ค่อยเสียบทีหลัง)

create table if not exists activity_media (
  id serial primary key,
  event_id int references events(id) on delete set null,
  title text not null,
  media_type text not null check (media_type in ('photo', 'video')),
  storage_path text,
  gdrive_file_id text,
  gdrive_url text,
  file_size_bytes bigint not null default 0,
  age_group text,
  uploaded_by uuid references profiles(id) on delete set null,
  created_at timestamptz default now()
);

create index if not exists idx_activity_media_event on activity_media(event_id);

alter table activity_media enable row level security;
drop policy if exists media_read on activity_media;
create policy media_read on activity_media for select to authenticated using (true);
drop policy if exists media_staff on activity_media;
create policy media_staff on activity_media for all using (is_club_staff());

insert into storage.buckets (id, name, public, file_size_limit)
values ('activity-media', 'activity-media', true, 52428800)
on conflict (id) do nothing;

drop policy if exists act_media_insert on storage.objects;
create policy act_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'activity-media' and is_club_staff());

drop policy if exists act_media_select on storage.objects;
create policy act_media_select on storage.objects for select to authenticated
  using (bucket_id = 'activity-media');

drop policy if exists act_media_delete on storage.objects;
create policy act_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'activity-media' and is_club_staff());

insert into settings(key, value) values
  ('gdrive_folder_id', '""'),
  ('gdrive_webhook_url', '""'),
  ('gdrive_sync_enabled', 'false')
on conflict (key) do nothing;
