
-- Fix: Add default for events.created_by
ALTER TABLE events ALTER COLUMN created_by SET DEFAULT auth.uid();

-- Fix: Add default for event_rsvps.user_id
ALTER TABLE event_rsvps ALTER COLUMN user_id SET DEFAULT auth.uid();
