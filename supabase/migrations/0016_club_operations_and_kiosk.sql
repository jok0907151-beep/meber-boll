-- 0016_club_operations_and_kiosk.sql
-- Kiosk 10-digit code + face photo, Club Inventory, Club Rules/Finance Approvals, Event RSVPs, Team Splits, and President/Meeting Voting (>60%)

-- 1. Profiles: 10-digit member code & goalkeeper flag
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS member_code_10 text UNIQUE;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_goalkeeper boolean NOT NULL DEFAULT false;

-- 2. Checkins: face photo URL & verify method (if checkins table exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'checkins') THEN
    ALTER TABLE checkins ADD COLUMN IF NOT EXISTS photo_url text;
    ALTER TABLE checkins ADD COLUMN IF NOT EXISTS verify_method text DEFAULT 'pin';
  END IF;
END $$;

-- 3. Club Inventory (ระบบอุปกรณ์ชมรม)
CREATE TABLE IF NOT EXISTS club_inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'อื่นๆ',
  quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  condition_status text NOT NULL DEFAULT 'usable' CHECK (condition_status IN ('usable', 'expired', 'destroyed', 'write_off')),
  notes text,
  updated_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inventory_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES club_inventory(id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('add', 'borrow', 'return', 'expire', 'destroy', 'write_off')),
  qty_delta integer NOT NULL,
  reason text,
  actor_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE club_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone authenticated can read inventory" ON club_inventory FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff can manage inventory" ON club_inventory FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('owner', 'finance', 'coach'))
);
CREATE POLICY "Anyone authenticated can read inventory logs" ON inventory_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff can insert inventory logs" ON inventory_logs FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('owner', 'finance', 'coach'))
);

-- 4. Event RSVPs (ยอมรับ / ปฏิเสธ ค่ากิจกรรม) & Team Splits (50/50 vs 90/10)
CREATE TABLE IF NOT EXISTS event_rsvps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL,
  member_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('accepted', 'declined')),
  note text,
  responded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, member_id)
);

CREATE TABLE IF NOT EXISTS team_splits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL,
  mode text NOT NULL CHECK (mode IN ('50_50', '90_10')),
  objective text,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE event_rsvps ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_splits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members manage own rsvp" ON event_rsvps FOR ALL TO authenticated USING (member_id = auth.uid()) WITH CHECK (member_id = auth.uid());
CREATE POLICY "Staff read all rsvps" ON event_rsvps FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('owner', 'finance', 'coach'))
);
CREATE POLICY "Authenticated read team splits" ON team_splits FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff manage team splits" ON team_splits FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('owner', 'finance', 'coach'))
);

-- 5. Finance Approvals (อนุมัติ 3 คนขึ้นไป / ประชุม 5 คนขึ้นไป)
CREATE TABLE IF NOT EXISTS finance_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ref_type text NOT NULL CHECK (ref_type IN ('event_invite', 'meeting', 'donation', 'expense')),
  ref_id uuid NOT NULL,
  approver_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  decision text NOT NULL CHECK (decision IN ('approved', 'rejected')),
  comment text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ref_type, ref_id, approver_id)
);

ALTER TABLE finance_approvals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated read approvals" ON finance_approvals FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff insert own approval" ON finance_approvals FOR INSERT TO authenticated WITH CHECK (
  approver_id = auth.uid() AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('owner', 'finance', 'coach'))
);

-- 6. Club Votes (โหวตเลือกประธาน & เรียกประชุม >60%)
CREATE TABLE IF NOT EXISTS club_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('president', 'meeting_call')),
  title text NOT NULL,
  description text,
  options jsonb NOT NULL DEFAULT '["เห็นด้วย", "ไม่เห็นด้วย"]'::jsonb,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'passed')),
  threshold_pct integer NOT NULL DEFAULT 60,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  closes_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS club_vote_ballots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vote_id uuid NOT NULL REFERENCES club_votes(id) ON DELETE CASCADE,
  voter_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  choice text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (vote_id, voter_id)
);

ALTER TABLE club_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE club_vote_ballots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated read votes" ON club_votes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff manage votes" ON club_votes FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('owner', 'finance'))
);
CREATE POLICY "Authenticated read ballots" ON club_vote_ballots FOR SELECT TO authenticated USING (true);
CREATE POLICY "Members cast own ballot" ON club_vote_ballots FOR INSERT TO authenticated WITH CHECK (voter_id = auth.uid());

-- 7. Default Club Rules & Rates in settings
INSERT INTO settings (key, value) VALUES
  ('club_monthly_member_fee', '50'::jsonb),
  ('club_sponsor_rate_per_day', '1000'::jsonb),
  ('club_play_monthly_window', '"28-3"'::jsonb),
  ('club_goalkeeper_free', 'true'::jsonb),
  ('club_approval_invite_min', '3'::jsonb),
  ('club_approval_meeting_min', '5'::jsonb),
  ('club_vote_meeting_threshold_pct', '60'::jsonb)
ON CONFLICT (key) DO NOTHING;
