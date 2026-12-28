
-- Enhanced messaging: read receipts, typing indicators, message reactions
ALTER TABLE messages ADD COLUMN IF NOT EXISTS read_at timestamptz DEFAULT null;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS image_url text DEFAULT null;

-- Group conversations support
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS is_group boolean DEFAULT false;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS group_name text DEFAULT null;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS group_avatar_url text DEFAULT null;

-- Conversation members (for group chats)
CREATE TABLE IF NOT EXISTS conversation_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'moderator', 'member')),
  joined_at timestamptz DEFAULT now(),
  UNIQUE(conversation_id, user_id)
);
ALTER TABLE conversation_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "conv_members_select" ON conversation_members FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "conv_members_insert_own" ON conversation_members FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "conv_members_delete_own" ON conversation_members FOR DELETE
  TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "conv_members_update_own" ON conversation_members FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Events with RSVP
CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text DEFAULT '',
  event_date timestamptz NOT NULL,
  location text DEFAULT '',
  image_url text DEFAULT null,
  created_by uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "events_select_all" ON events FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "events_insert_own" ON events FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = created_by);
CREATE POLICY "events_update_own" ON events FOR UPDATE
  TO authenticated USING (auth.uid() = created_by) WITH CHECK (auth.uid() = created_by);
CREATE POLICY "events_delete_own" ON events FOR DELETE
  TO authenticated USING (auth.uid() = created_by);

-- RSVPs
CREATE TABLE IF NOT EXISTS event_rsvps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'going' CHECK (status IN ('going', 'maybe', 'not_going')),
  created_at timestamptz DEFAULT now(),
  UNIQUE(event_id, user_id)
);
ALTER TABLE event_rsvps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rsvps_select_all" ON event_rsvps FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "rsvps_insert_own" ON event_rsvps FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "rsvps_update_own" ON event_rsvps FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "rsvps_delete_own" ON event_rsvps FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

-- Gamification: badges
CREATE TABLE IF NOT EXISTS user_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  badge_type text NOT NULL CHECK (badge_type IN ('first_post', 'first_message', 'early_adopter', 'social_butterfly', 'group_creator', 'photographer', 'chatterbox', 'event_organizer')),
  earned_at timestamptz DEFAULT now(),
  UNIQUE(user_id, badge_type)
);
ALTER TABLE user_badges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "badges_select_all" ON user_badges FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "badges_insert_own" ON user_badges FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "badges_delete_own" ON user_badges FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

-- User streaks
CREATE TABLE IF NOT EXISTS user_streaks (
  user_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  current_streak integer NOT NULL DEFAULT 0,
  longest_streak integer NOT NULL DEFAULT 0,
  last_active_date date DEFAULT current_date,
  total_points integer NOT NULL DEFAULT 0
);
ALTER TABLE user_streaks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "streaks_select_all" ON user_streaks FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "streaks_insert_own" ON user_streaks FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "streaks_update_own" ON user_streaks FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Notification preferences
CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  push_enabled boolean DEFAULT true,
  message_notifications boolean DEFAULT true,
  call_notifications boolean DEFAULT true,
  event_notifications boolean DEFAULT true,
  quiet_hours_start time DEFAULT null,
  quiet_hours_end time DEFAULT null
);
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "notif_prefs_select_own" ON notification_preferences FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "notif_prefs_insert_own" ON notification_preferences FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "notif_prefs_update_own" ON notification_preferences FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Add read_at policy for messages
CREATE POLICY "messages_update_own_read" ON messages FOR UPDATE
  TO authenticated USING (auth.uid() = sender_id) WITH CHECK (auth.uid() = sender_id);
