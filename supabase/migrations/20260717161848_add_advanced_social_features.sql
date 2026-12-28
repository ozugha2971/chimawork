/*
# Add Advanced Social Features

## Overview
Adds schema for voice rooms, creator economy (tipping + NFT badges), 
cross-platform integrations (Spotify/YouTube/Twitch), ghost mode, 
mood-based themes, AI avatars, post translations, and Blood Points ledger.

## New Tables

1. `voice_rooms` — Discord-style drop-in voice rooms
   - id, name, topic, host_id (FK profiles), is_live, max_speakers, filter_theme, created_at
   
2. `voice_room_participants` — Users currently in a voice room
   - id, room_id (FK voice_rooms), user_id (FK profiles), role (speaker/listener), joined_at

3. `tips` — Creator economy tipping
   - id, sender_id (FK profiles), receiver_id (FK profiles), amount (int), message, created_at

4. `nft_badges` — NFT-style verified creator badges
   - id, user_id (FK profiles), badge_name, description, rarity (common/rare/legendary), metadata_uri, created_at

5. `user_integrations` — Connected third-party accounts
   - id, user_id (FK profiles), platform (spotify/youtube/twitch), display_name, currently_playing, is_live, updated_at

6. `ai_avatars` — AI-generated avatar history
   - id, user_id (FK profiles), prompt, result_url, created_at

7. `post_translations` — Cached auto-translations for posts
   - id, post_id (FK posts), language, translated_content, created_at

8. `blood_point_ledger` — Blood Points transaction log
   - id, user_id (FK profiles), points (int), reason, created_at

## Modified Tables

1. `profiles` — Added columns:
   - ghost_mode (boolean, default false) — anonymous browsing/posting
   - theme_preference (text, default 'dark-gold') — mood theme selection
   - unlocked_themes (text[], default '{}') — themes the user has unlocked
   - blood_points (int, default 0) — total Blood Points balance
   - is_verified_creator (boolean, default false) — creator economy flag

## Security
- RLS enabled on all new tables
- Owner-scoped policies for tips, ai_avatars, user_integrations
- Participant-scoped policies for voice_room_participants
- Public read for voice_rooms, nft_badges, post_translations, blood_point_ledger
- All writes require authentication
*/

-- ============ PROFILES NEW COLUMNS ============
DO $$ BEGIN
  ALTER TABLE profiles ADD COLUMN ghost_mode boolean NOT NULL DEFAULT false;
EXCEPTION WHEN duplicate_column THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE profiles ADD COLUMN theme_preference text NOT NULL DEFAULT 'dark-gold';
EXCEPTION WHEN duplicate_column THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE profiles ADD COLUMN unlocked_themes text[] NOT NULL DEFAULT '{}';
EXCEPTION WHEN duplicate_column THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE profiles ADD COLUMN blood_points integer NOT NULL DEFAULT 0;
EXCEPTION WHEN duplicate_column THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE profiles ADD COLUMN is_verified_creator boolean NOT NULL DEFAULT false;
EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- ============ VOICE ROOMS ============
CREATE TABLE IF NOT EXISTS voice_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  topic text DEFAULT '',
  host_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  is_live boolean NOT NULL DEFAULT true,
  max_speakers integer NOT NULL DEFAULT 6,
  filter_theme text NOT NULL DEFAULT 'none',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE voice_rooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_voice_rooms" ON voice_rooms;
CREATE POLICY "select_voice_rooms" ON voice_rooms FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_voice_rooms" ON voice_rooms;
CREATE POLICY "insert_voice_rooms" ON voice_rooms FOR INSERT TO authenticated WITH CHECK (auth.uid() = host_id);

DROP POLICY IF EXISTS "update_voice_rooms" ON voice_rooms;
CREATE POLICY "update_voice_rooms" ON voice_rooms FOR UPDATE TO authenticated USING (auth.uid() = host_id) WITH CHECK (auth.uid() = host_id);

DROP POLICY IF EXISTS "delete_voice_rooms" ON voice_rooms;
CREATE POLICY "delete_voice_rooms" ON voice_rooms FOR DELETE TO authenticated USING (auth.uid() = host_id);

-- ============ VOICE ROOM PARTICIPANTS ============
CREATE TABLE IF NOT EXISTS voice_room_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES voice_rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'listener',
  joined_at timestamptz DEFAULT now(),
  UNIQUE(room_id, user_id)
);

ALTER TABLE voice_room_participants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_vr_participants" ON voice_room_participants;
CREATE POLICY "select_vr_participants" ON voice_room_participants FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_vr_participants" ON voice_room_participants;
CREATE POLICY "insert_vr_participants" ON voice_room_participants FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_vr_participants" ON voice_room_participants;
CREATE POLICY "update_vr_participants" ON voice_room_participants FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_vr_participants" ON voice_room_participants;
CREATE POLICY "delete_vr_participants" ON voice_room_participants FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ============ TIPS ============
CREATE TABLE IF NOT EXISTS tips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  amount integer NOT NULL DEFAULT 10 CHECK (amount > 0),
  message text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE tips ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_tips" ON tips;
CREATE POLICY "select_tips" ON tips FOR SELECT TO authenticated USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

DROP POLICY IF EXISTS "insert_tips" ON tips;
CREATE POLICY "insert_tips" ON tips FOR INSERT TO authenticated WITH CHECK (auth.uid() = sender_id);

-- ============ NFT BADGES ============
CREATE TABLE IF NOT EXISTS nft_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  badge_name text NOT NULL,
  description text DEFAULT '',
  rarity text NOT NULL DEFAULT 'common' CHECK (rarity IN ('common', 'rare', 'legendary')),
  metadata_uri text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE nft_badges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_nft_badges" ON nft_badges;
CREATE POLICY "select_nft_badges" ON nft_badges FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_nft_badges" ON nft_badges;
CREATE POLICY "insert_nft_badges" ON nft_badges FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_nft_badges" ON nft_badges;
CREATE POLICY "delete_nft_badges" ON nft_badges FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ============ USER INTEGRATIONS ============
CREATE TABLE IF NOT EXISTS user_integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('spotify', 'youtube', 'twitch')),
  display_name text NOT NULL DEFAULT '',
  currently_playing text DEFAULT '',
  is_live boolean NOT NULL DEFAULT false,
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, platform)
);

ALTER TABLE user_integrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_integrations" ON user_integrations;
CREATE POLICY "select_integrations" ON user_integrations FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_integrations" ON user_integrations;
CREATE POLICY "insert_integrations" ON user_integrations FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_integrations" ON user_integrations;
CREATE POLICY "update_integrations" ON user_integrations FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_integrations" ON user_integrations;
CREATE POLICY "delete_integrations" ON user_integrations FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ============ AI AVATARS ============
CREATE TABLE IF NOT EXISTS ai_avatars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  prompt text NOT NULL,
  result_url text NOT NULL DEFAULT '',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE ai_avatars ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_ai_avatars" ON ai_avatars;
CREATE POLICY "select_ai_avatars" ON ai_avatars FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_ai_avatars" ON ai_avatars;
CREATE POLICY "insert_ai_avatars" ON ai_avatars FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_ai_avatars" ON ai_avatars;
CREATE POLICY "delete_ai_avatars" ON ai_avatars FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ============ POST TRANSLATIONS ============
CREATE TABLE IF NOT EXISTS post_translations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  language text NOT NULL,
  translated_content text NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(post_id, language)
);

ALTER TABLE post_translations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_translations" ON post_translations;
CREATE POLICY "select_translations" ON post_translations FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_translations" ON post_translations;
CREATE POLICY "insert_translations" ON post_translations FOR INSERT TO authenticated WITH CHECK (true);

-- ============ BLOOD POINT LEDGER ============
CREATE TABLE IF NOT EXISTS blood_point_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  points integer NOT NULL,
  reason text NOT NULL DEFAULT '',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE blood_point_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_bpl" ON blood_point_ledger;
CREATE POLICY "select_bpl" ON blood_point_ledger FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_bpl" ON blood_point_ledger;
CREATE POLICY "insert_bpl" ON blood_point_ledger FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- ============ INDEXES ============
CREATE INDEX IF NOT EXISTS idx_voice_rooms_live ON voice_rooms(is_live) WHERE is_live = true;
CREATE INDEX IF NOT EXISTS idx_vr_participants_room ON voice_room_participants(room_id);
CREATE INDEX IF NOT EXISTS idx_tips_receiver ON tips(receiver_id);
CREATE INDEX IF NOT EXISTS idx_nft_badges_user ON nft_badges(user_id);
CREATE INDEX IF NOT EXISTS idx_integrations_user ON user_integrations(user_id);
CREATE INDEX IF NOT EXISTS idx_bpl_user ON blood_point_ledger(user_id);

-- ============ TRIGGERS: Award Blood Points ============
CREATE OR REPLACE FUNCTION award_blood_points(p_user_id uuid, p_points integer, p_reason text)
RETURNS void AS $$
BEGIN
  UPDATE profiles SET blood_points = blood_points + p_points WHERE id = p_user_id;
  INSERT INTO blood_point_ledger (user_id, points, reason) VALUES (p_user_id, p_points, p_reason);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Award points on tip received
CREATE OR REPLACE FUNCTION on_tip_received()
RETURNS trigger AS $$
BEGIN
  PERFORM award_blood_points(NEW.receiver_id, NEW.amount, 'tip_received');
  PERFORM award_blood_points(NEW.sender_id, 5, 'tip_sent');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_tip_insert ON tips;
CREATE TRIGGER on_tip_insert AFTER INSERT ON tips
FOR EACH ROW EXECUTE FUNCTION on_tip_received();

-- Award points on post creation
CREATE OR REPLACE FUNCTION on_post_blood_points()
RETURNS trigger AS $$
BEGIN
  PERFORM award_blood_points(NEW.author_id, 10, 'post_created');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_post_blood_points_trigger ON posts;
CREATE TRIGGER on_post_blood_points_trigger AFTER INSERT ON posts
FOR EACH ROW EXECUTE FUNCTION on_post_blood_points();

-- Award points on message sent
CREATE OR REPLACE FUNCTION on_message_blood_points()
RETURNS trigger AS $$
BEGIN
  PERFORM award_blood_points(NEW.sender_id, 2, 'message_sent');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_message_blood_points_trigger ON messages;
CREATE TRIGGER on_message_blood_points_trigger AFTER INSERT ON messages
FOR EACH ROW EXECUTE FUNCTION on_message_blood_points();

-- Award points on voice room creation
CREATE OR REPLACE FUNCTION on_voice_room_blood_points()
RETURNS trigger AS $$
BEGIN
  PERFORM award_blood_points(NEW.host_id, 15, 'voice_room_created');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_voice_room_blood_points_trigger ON voice_rooms;
CREATE TRIGGER on_voice_room_blood_points_trigger AFTER INSERT ON voice_rooms
FOR EACH ROW EXECUTE FUNCTION on_voice_room_blood_points();

-- Unlock themes at blood point thresholds via function
CREATE OR REPLACE FUNCTION check_theme_unlocks(p_user_id uuid)
RETURNS text[] AS $$
DECLARE
  pts integer;
  unlocked text[];
  new_unlocks text[] := '{}';
BEGIN
  SELECT blood_points INTO pts FROM profiles WHERE id = p_user_id;
  SELECT unlocked_themes INTO unlocked FROM profiles WHERE id = p_user_id;
  
  IF pts >= 100 AND NOT ('neon' = ANY(unlocked)) THEN
    new_unlocks := array_append(new_unlocks, 'neon');
  END IF;
  IF pts >= 500 AND NOT ('embossed-gold' = ANY(unlocked)) THEN
    new_unlocks := array_append(new_unlocks, 'embossed-gold');
  END IF;
  IF pts >= 1000 AND NOT ('royal-gold' = ANY(unlocked)) THEN
    new_unlocks := array_append(new_unlocks, 'royal-gold');
  END IF;
  
  IF array_length(new_unlocks, 1) > 0 THEN
    UPDATE profiles 
    SET unlocked_themes = unlocked_themes || new_unlocks 
    WHERE id = p_user_id;
  END IF;
  
  RETURN new_unlocks;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
