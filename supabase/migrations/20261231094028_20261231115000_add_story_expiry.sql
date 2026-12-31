/*
# Add 24-hour Story expiry

1. Plain-English summary
Story publishing now stores an expiration time. Bloody posts remain permanent
public discoveries, while new Story posts expire after 24 hours.

2. Modified table
- `posts`
  - New nullable `expires_at` timestamp. Bloody posts use NULL; Story posts
    use a timestamp 24 hours after publishing.
  - Existing posts remain available because their value is NULL.

3. Security
- No policy changes are required. Existing posts visibility and owner rules
  still govern access; the application excludes expired Story rows from its
  Story query.

4. Important notes
- Non-destructive and idempotent.
- Expiration is enforced in the UI query for this client; a future cleanup job
  may remove expired media separately without changing access ownership.
*/

ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS expires_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_posts_expires_at
  ON public.posts (expires_at);
