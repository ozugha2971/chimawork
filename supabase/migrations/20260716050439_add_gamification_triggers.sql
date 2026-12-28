
-- Function to update streak when user is active
CREATE OR REPLACE FUNCTION update_user_streak(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  today date := current_date;
  yesterday date := current_date - 1;
  current_streak integer;
  last_active date;
BEGIN
  SELECT current_streak, last_active_date INTO current_streak, last_active
  FROM user_streaks WHERE user_id = p_user_id;

  IF NOT FOUND THEN
    INSERT INTO user_streaks (user_id, current_streak, longest_streak, last_active_date, total_points)
    VALUES (p_user_id, 1, 1, today, 10)
    ON CONFLICT (user_id) DO NOTHING;
    RETURN;
  END IF;

  IF last_active = today THEN
    RETURN;
  ELSIF last_active = yesterday THEN
    current_streak := current_streak + 1;
  ELSE
    current_streak := 1;
  END IF;

  UPDATE user_streaks
  SET current_streak = current_streak,
      longest_streak = GREATEST(longest_streak, current_streak),
      last_active_date = today,
      total_points = total_points + 10
  WHERE user_id = p_user_id;
END;
$$;

-- Function to award badge
CREATE OR REPLACE FUNCTION award_badge(p_user_id uuid, p_badge_type text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO user_badges (user_id, badge_type)
  VALUES (p_user_id, p_badge_type)
  ON CONFLICT (user_id, badge_type) DO NOTHING;
END;
$$;

-- Auto-award badges on post creation
CREATE OR REPLACE FUNCTION handle_new_post()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  PERFORM update_user_streak(NEW.author_id);
  PERFORM award_badge(NEW.author_id, 'first_post');
  IF NEW.image_url IS NOT NULL AND NEW.image_url != '' THEN
    PERFORM award_badge(NEW.author_id, 'photographer');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_post_created ON posts;
CREATE TRIGGER on_post_created
  AFTER INSERT ON posts
  FOR EACH ROW EXECUTE FUNCTION handle_new_post();

-- Auto-award badges on message creation
CREATE OR REPLACE FUNCTION handle_new_message()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  PERFORM update_user_streak(NEW.sender_id);
  PERFORM award_badge(NEW.sender_id, 'first_message');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_message_created ON messages;
CREATE TRIGGER on_message_created
  AFTER INSERT ON messages
  FOR EACH ROW EXECUTE FUNCTION handle_new_message();

-- Auto-award badge on group creation
CREATE OR REPLACE FUNCTION handle_new_group()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  PERFORM award_badge(NEW.created_by, 'group_creator');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_group_created ON groups;
CREATE TRIGGER on_group_created
  AFTER INSERT ON groups
  FOR EACH ROW EXECUTE FUNCTION handle_new_group();

-- Auto-award badge on event creation
CREATE OR REPLACE FUNCTION handle_new_event()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  PERFORM award_badge(NEW.created_by, 'event_organizer');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_event_created ON events;
CREATE TRIGGER on_event_created
  AFTER INSERT ON events
  FOR EACH ROW EXECUTE FUNCTION handle_new_event();
