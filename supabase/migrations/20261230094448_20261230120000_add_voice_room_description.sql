/*
# Add voice room descriptions

1. Changes
- Adds `voice_rooms.description`, an optional text description shown on room cards and accepted when creating a room.

2. Compatibility
- Existing voice rooms are preserved and receive an empty description.
- The change is idempotent and safe to re-apply after a delayed response.

3. Security
- No new table or access surface is created.
- Existing `voice_rooms` row-level security policies continue to protect the data.
*/

ALTER TABLE public.voice_rooms
  ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';
