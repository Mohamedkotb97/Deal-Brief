-- Migration: deals_rls_policies
-- Created at: 1770001252

ALTER TABLE deals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all operations on deals" ON deals
  FOR ALL USING (true) WITH CHECK (true);

CREATE INDEX idx_deals_status ON deals(status);
CREATE INDEX idx_deals_content_hash ON deals(content_hash);
CREATE INDEX idx_deals_created_at ON deals(created_at DESC);;