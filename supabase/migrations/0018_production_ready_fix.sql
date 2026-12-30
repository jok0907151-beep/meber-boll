-- 0018_production_ready_fix.sql
-- Fixes 42501 permission denied on 0016/0017 tables, fixes event_rsvps.event_id type (uuid -> text),
-- and configures the 3 clean core club packages + direct field check-in setting.

-- 1. Fix table grants for 0016 & 0017 tables (RLS policies remain enforced for authenticated users)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT ALL ON TABLE
  public.club_inventory,
  public.inventory_logs,
  public.event_rsvps,
  public.team_splits,
  public.finance_approvals,
  public.club_votes,
  public.club_vote_ballots,
  public.event_approvals
TO authenticated, service_role;

GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO authenticated, service_role;

-- 2. Fix event_rsvps.event_id from uuid to text so it matches integer events.id (stored as text)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'event_rsvps'
      AND column_name = 'event_id'
      AND data_type = 'uuid'
  ) THEN
    ALTER TABLE public.event_rsvps
      ALTER COLUMN event_id TYPE text USING event_id::text;
  END IF;
END $$;

-- 3. Allow direct admin/coach field check-in for members who did not bring a phone
INSERT INTO public.settings (key, value)
VALUES ('require_member_confirm_manual', 'false'::jsonb)
ON CONFLICT (key) DO UPDATE SET value = 'false'::jsonb;

-- 4. Clean up duplicate packages and leave 3 core packages active
UPDATE public.packages SET active = false WHERE name IN ('บอล ทุกวัน', 'รายปี', 'ครอบครัว/เยาวชน');
UPDATE public.packages SET name = 'รายวัน (เตะบอล)', price = 50, duration_days = 1, active = true WHERE name IN ('รายครั้ง', 'รายวัน (เตะบอล)');
UPDATE public.packages SET name = 'เหมาเดือน (เก็บ 28–3)', price = 300, duration_days = 30, active = true WHERE name IN ('รายเดือน', 'เหมาเดือน (เก็บ 28–3)');

INSERT INTO public.packages (name, price, duration_days, active)
SELECT 'ค่าบำรุงสมาชิกชมรม', 50, 30, true
WHERE NOT EXISTS (SELECT 1 FROM public.packages WHERE name = 'ค่าบำรุงสมาชิกชมรม');

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
