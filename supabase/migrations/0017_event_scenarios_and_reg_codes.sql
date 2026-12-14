-- 0017_event_scenarios_and_reg_codes.sql
-- Supports 4 club event billing/approval scenarios, registration windows, shirt sizing, and editable registration codes

-- 1. Events extensions
ALTER TABLE events ADD COLUMN IF NOT EXISTS billing_mode text NOT NULL DEFAULT 'daily_or_monthly'
  CHECK (billing_mode IN ('daily_or_monthly', 'free_club_budget', 'shirt_copay', 'club_tournament'));
ALTER TABLE events ADD COLUMN IF NOT EXISTS member_fee numeric(10,2) NOT NULL DEFAULT 0;
ALTER TABLE events ADD COLUMN IF NOT EXISTS club_subsidy_per_person numeric(10,2) NOT NULL DEFAULT 0;
ALTER TABLE events ADD COLUMN IF NOT EXISTS club_budget_total numeric(10,2) NOT NULL DEFAULT 0;
ALTER TABLE events ADD COLUMN IF NOT EXISTS required_approvals integer NOT NULL DEFAULT 0;
ALTER TABLE events ADD COLUMN IF NOT EXISTS reg_open_at timestamptz;
ALTER TABLE events ADD COLUMN IF NOT EXISTS reg_close_at timestamptz;
ALTER TABLE events ADD COLUMN IF NOT EXISTS is_cancelled boolean NOT NULL DEFAULT false;
ALTER TABLE events ADD COLUMN IF NOT EXISTS sponsors jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE events DROP CONSTRAINT IF EXISTS events_type_check;
ALTER TABLE events ADD CONSTRAINT events_type_check CHECK (type IN ('training', 'match', 'activity'));

-- 2. Event Approvals (e.g. 3+ approvers for Oct 1 free event / club budget withdrawal)
CREATE TABLE IF NOT EXISTS event_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id integer NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  approver_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  decision text NOT NULL CHECK (decision IN ('approved', 'rejected')),
  comment text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, approver_id)
);

ALTER TABLE event_approvals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated read event approvals" ON event_approvals FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff upsert own event approval" ON event_approvals FOR ALL TO authenticated
  USING (approver_id = auth.uid() AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('owner', 'finance', 'coach')))
  WITH CHECK (approver_id = auth.uid() AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('owner', 'finance', 'coach')));

-- 3. Event RSVPs extensions (shirt size/number, sponsor, due amount, payment status)
ALTER TABLE event_rsvps ADD COLUMN IF NOT EXISTS shirt_size text;
ALTER TABLE event_rsvps ADD COLUMN IF NOT EXISTS shirt_number text;
ALTER TABLE event_rsvps ADD COLUMN IF NOT EXISTS sponsor_name text;
ALTER TABLE event_rsvps ADD COLUMN IF NOT EXISTS amount_due numeric(10,2) NOT NULL DEFAULT 0;
ALTER TABLE event_rsvps ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'unpaid'
  CHECK (payment_status IN ('unpaid', 'paid', 'monthly_covered', 'free'));

CREATE POLICY "Staff manage all rsvps" ON event_rsvps FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('owner', 'finance', 'coach')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('owner', 'finance', 'coach')));

-- 4. Setting for editable registration codes by members
INSERT INTO settings (key, value) VALUES
  ('allow_member_change_reg_code', 'true'::jsonb)
ON CONFLICT (key) DO NOTHING;
