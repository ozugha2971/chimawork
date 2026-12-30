/*
# Enable video posts and realtime call signaling

1. New post capability
- Adds `posts.media_type` with `image` and `video` values.
- Existing posts remain images automatically.

2. Storage
- Creates a private `posts` storage bucket when it does not already exist.
- Authenticated members can read post media.
- Members can upload only into a folder named with their own user id.
- Members can delete only files they own.

3. Calls
- Adds `call_signals` to the Supabase realtime publication so audio and video offers, answers, and ICE candidates reach the other participant.

4. Safety notes
- Existing post rows are preserved.
- The migration is idempotent and safe to re-apply after a delayed response.
- No anonymous access is added.
*/

ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS media_type text NOT NULL DEFAULT 'image';

DO $$
BEGIN
  ALTER TABLE public.posts
    ADD CONSTRAINT posts_media_type_check CHECK (media_type IN ('image', 'video'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

INSERT INTO storage.buckets (id, name, public)
VALUES ('posts', 'posts', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "posts_media_authenticated_read" ON storage.objects;
CREATE POLICY "posts_media_authenticated_read" ON storage.objects FOR SELECT
TO authenticated USING (bucket_id = 'posts');

DROP POLICY IF EXISTS "posts_media_owner_upload" ON storage.objects;
CREATE POLICY "posts_media_owner_upload" ON storage.objects FOR INSERT
TO authenticated WITH CHECK (
  bucket_id = 'posts'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "posts_media_owner_delete" ON storage.objects;
CREATE POLICY "posts_media_owner_delete" ON storage.objects FOR DELETE
TO authenticated USING (
  bucket_id = 'posts'
  AND owner = auth.uid()
);

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.call_signals;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
