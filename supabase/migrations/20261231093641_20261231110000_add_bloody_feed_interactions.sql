/*
# Add Bloody short-video feed interactions

1. Plain-English summary
Adds the durable data needed for BLOODLINE's global Bloody short-video feed.
A video can now be explicitly published to Bloody or kept in Story, and users
can follow creators and leave comments on visible videos.

2. Modified table
- `posts`
  - `destination`: `story` or `bloody`; existing posts remain Story posts.
  - `location`: optional creator-provided region label, defaulting to an empty
    string so existing rows remain valid.
  - A CHECK constraint limits destination values.

3. New tables
- `profile_follows`
  - `follower_id`: signed-in user who follows.
  - `following_id`: creator being followed.
  - Unique pair prevents duplicate follows.
- `post_comments`
  - `post_id`: post receiving the comment.
  - `author_id`: signed-in user who wrote it.
  - `content`: text of the comment.
  - `created_at`: creation timestamp.

4. Security
- Both new tables have RLS enabled.
- Only authenticated users can use the tables.
- Follow rows can only be created or deleted by their follower.
- Comment rows can only be created, updated, or deleted by their author.
- Comments are readable only when the related post is readable by the caller:
  the caller owns it, it is public, or the caller is an accepted contact.
- Grants are limited to authenticated users and the CRUD operations used by the
  client. No anonymous access is added.

5. Important notes
- Idempotent: columns, constraints, tables, indexes, grants, and policies can
  be safely applied again.
- Non-destructive: existing posts are preserved and default to Story.
- Media remains in the existing private `posts` bucket and continues to use
  signed URLs.
*/

ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS destination text NOT NULL DEFAULT 'story',
  ADD COLUMN IF NOT EXISTS location text NOT NULL DEFAULT '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'posts_destination_check'
      AND conrelid = 'public.posts'::regclass
  ) THEN
    ALTER TABLE public.posts
      ADD CONSTRAINT posts_destination_check
      CHECK (destination IN ('story', 'bloody'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_posts_bloody_feed
  ON public.posts (destination, visibility, media_type, created_at DESC);

CREATE TABLE IF NOT EXISTS public.profile_follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profile_follows_no_self_follow CHECK (follower_id <> following_id),
  CONSTRAINT profile_follows_unique_pair UNIQUE (follower_id, following_id)
);

ALTER TABLE public.profile_follows ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profile_follows TO authenticated;

DROP POLICY IF EXISTS "profile_follows_select_related" ON public.profile_follows;
CREATE POLICY "profile_follows_select_related"
ON public.profile_follows FOR SELECT
TO authenticated
USING (auth.uid() = follower_id OR auth.uid() = following_id);

DROP POLICY IF EXISTS "profile_follows_insert_own" ON public.profile_follows;
CREATE POLICY "profile_follows_insert_own"
ON public.profile_follows FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = follower_id AND follower_id <> following_id);

DROP POLICY IF EXISTS "profile_follows_update_own" ON public.profile_follows;
CREATE POLICY "profile_follows_update_own"
ON public.profile_follows FOR UPDATE
TO authenticated
USING (auth.uid() = follower_id)
WITH CHECK (auth.uid() = follower_id AND follower_id <> following_id);

DROP POLICY IF EXISTS "profile_follows_delete_own" ON public.profile_follows;
CREATE POLICY "profile_follows_delete_own"
ON public.profile_follows FOR DELETE
TO authenticated
USING (auth.uid() = follower_id);

CREATE INDEX IF NOT EXISTS idx_profile_follows_follower
  ON public.profile_follows (follower_id);
CREATE INDEX IF NOT EXISTS idx_profile_follows_following
  ON public.profile_follows (following_id);

CREATE TABLE IF NOT EXISTS public.post_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  author_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.post_comments ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.post_comments TO authenticated;

DROP POLICY IF EXISTS "post_comments_select_visible" ON public.post_comments;
CREATE POLICY "post_comments_select_visible"
ON public.post_comments FOR SELECT
TO authenticated
USING (
  author_id = auth.uid()
  OR EXISTS (
    SELECT 1
    FROM public.posts
    WHERE posts.id = post_comments.post_id
      AND (
        posts.author_id = auth.uid()
        OR posts.visibility = 'public'
        OR public.is_accepted_contact(posts.author_id)
      )
  )
);

DROP POLICY IF EXISTS "post_comments_insert_own" ON public.post_comments;
CREATE POLICY "post_comments_insert_own"
ON public.post_comments FOR INSERT
TO authenticated
WITH CHECK (
  author_id = auth.uid()
  AND EXISTS (
    SELECT 1
    FROM public.posts
    WHERE posts.id = post_comments.post_id
      AND (
        posts.author_id = auth.uid()
        OR posts.visibility = 'public'
        OR public.is_accepted_contact(posts.author_id)
      )
  )
);

DROP POLICY IF EXISTS "post_comments_update_own" ON public.post_comments;
CREATE POLICY "post_comments_update_own"
ON public.post_comments FOR UPDATE
TO authenticated
USING (author_id = auth.uid())
WITH CHECK (author_id = auth.uid());

DROP POLICY IF EXISTS "post_comments_delete_own" ON public.post_comments;
CREATE POLICY "post_comments_delete_own"
ON public.post_comments FOR DELETE
TO authenticated
USING (author_id = auth.uid());

CREATE INDEX IF NOT EXISTS idx_post_comments_post_created
  ON public.post_comments (post_id, created_at ASC);
