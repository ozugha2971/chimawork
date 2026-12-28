
-- User presence table: tracks who is online in real-time
CREATE TABLE IF NOT EXISTS user_presence (
  user_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  is_online boolean NOT NULL DEFAULT false,
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE user_presence ENABLE ROW LEVEL SECURITY;

CREATE POLICY "presence_select" ON user_presence FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "presence_insert" ON user_presence FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "presence_update" ON user_presence FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "presence_delete" ON user_presence FOR DELETE
  TO authenticated USING (auth.uid() = user_id);
