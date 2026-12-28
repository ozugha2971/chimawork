
-- Call signaling table for WebRTC
CREATE TABLE IF NOT EXISTS call_signals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  caller_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  message_type text NOT NULL CHECK (message_type IN ('offer', 'answer', 'ice-candidate', 'call-end', 'call-reject')),
  data text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE call_signals ENABLE ROW LEVEL SECURITY;

-- Both caller and target can read their own signals
CREATE POLICY "call_signals_select" ON call_signals FOR SELECT
  TO authenticated USING (auth.uid() = caller_id OR auth.uid() = target_id);

-- Authenticated users can insert signals
CREATE POLICY "call_signals_insert" ON call_signals FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = caller_id);

-- Users can delete their own signals
CREATE POLICY "call_signals_delete" ON call_signals FOR DELETE
  TO authenticated USING (auth.uid() = caller_id OR auth.uid() = target_id);

-- Auto-clean old signals (older than 5 minutes)
CREATE INDEX IF NOT EXISTS call_signals_created_at_idx ON call_signals (created_at);
