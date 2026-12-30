/*
# Add story visibility (Friends vs Public) to posts

1. Plain-English summary
The feed/stories page is being renamed to "Story". Authors can now choose who
sees each story: only their accepted friends ("friends") or everyone
("public"). Until now every row was readable by every signed-in user; after
this migration friend-only stories are hidden from non-friends at the database
level, not just in the UI.

2. Modified tables
- `posts`
  - New column `visibility text NOT NULL DEFAULT 'friends'` with a CHECK
    constraint limiting values to 'friends' or 'public'. Existing rows keep
    working and default to 'friends' (the current app-wide behaviour was
    "visible to the community", but the safest default going forward is
    friends-only; the author can flip any story to public).

3. Security changes
- Replace the blanket SELECT policy `posts_select_all` (USING (true)) with
  `posts_select_visible`: a signed-in user can read a story only if
  - they wrote it (auth.uid() = author_id), OR
  - it is public (visibility = 'public'), OR
  - they are an accepted contact of the author
    (public.is_accepted_contact(author_id)).
  Still scoped TO authenticated (the app requires sign-in).
- INSERT / UPDATE / DELETE policies are unchanged and remain owner-scoped.
- INSERT grant: authenticated already holds a table-wide INSERT grant, which
  is required because the client sends author_id, content, image_url,
  media_type and now visibility. No grant changes are needed; SELECT is
  likewise already granted.
- `is_accepted_contact(uuid)` is an existing SECURITY DEFINER function, so
  calling it inside the policy does not leak friend data.

4. Important notes
- Idempotent: ADD COLUMN IF NOT EXISTS, DO-block for the CHECK constraint,
  DROP POLICY IF EXISTS before CREATE POLICY.
- Non-destructive: no columns are dropped or type-changed.
- The storage layer stays as-is: media lives in the private `posts` bucket
  and is served through short-lived signed URLs already issued by the app.
*/

ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'friends';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'posts_visibility_check'
      AND conrelid = 'public.posts'::regclass
  ) THEN
    ALTER TABLE public.posts
      ADD CONSTRAINT posts_visibility_check
      CHECK (visibility IN ('friends', 'public'));
  END IF;
END $$;

DROP POLICY IF EXISTS "posts_select_all" ON public.posts;

CREATE POLICY "posts_select_visible"
ON public.posts FOR SELECT
TO authenticated
USING (
  auth.uid() = author_id
  OR visibility = 'public'
  OR public.is_accepted_contact(author_id)
);
