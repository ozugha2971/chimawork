/*
# Add private Chat attachments and 36-hour Story cleanup

1. Plain-English summary
- Adds attachment metadata to messages so people can send a photo, video, or file from Chat.
- Creates a private message-attachments storage bucket. Only the sender and the participants in the matching conversation can read an attachment.
- Extends Story lifetime to 36 hours for new and existing Story rows that did not already have an expiry.
- Adds a scheduled database cleanup that removes expired Story rows automatically. Removing the row also removes its likes and comments through the existing cascade relationships; expired media becomes inaccessible through the app.

2. Modified tables and columns
- `messages`
  - `media_type`: optional attachment type: `image`, `video`, or `file`.
  - Existing `image_url` stores the private attachment path when a message has a file.
- `posts`
  - Existing `expires_at` values remain unchanged when already set.
  - Story rows without an expiry receive a 36-hour expiry based on `created_at`.

3. New storage bucket
- `message-attachments`: private bucket with a 25 MB upload limit and common image, video, document, and archive MIME types.

4. Security
- Chat attachments can only be uploaded into the signed-in sender's folder.
- A Chat attachment can only be read by its owner or a participant in the related conversation who is allowed to read that conversation.
- Only the attachment owner can delete the object.
- Message write policies require attachment paths to begin with the signed-in sender's id and restrict attachment types to the allowed values.
- No anonymous attachment access is granted.

5. Scheduled cleanup
- Creates `cleanup_expired_stories()` as a non-public security-definer function.
- Enables the available `pg_cron` extension and schedules one job named `cleanup-expired-stories` to run every 15 minutes.
- Re-running this migration replaces that named job without creating duplicates.

6. Important notes
- This migration is idempotent and non-destructive to unexpired Stories, messages, and attachments.
- The browser still shows only a generic upload error; database and storage details are not exposed to users.
*/

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS media_type text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'messages_media_type_check'
      AND conrelid = 'public.messages'::regclass
  ) THEN
    ALTER TABLE public.messages
      ADD CONSTRAINT messages_media_type_check
      CHECK (media_type IS NULL OR media_type IN ('image', 'video', 'file'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_messages_image_url
  ON public.messages (image_url)
  WHERE image_url IS NOT NULL;

DROP POLICY IF EXISTS "messages_insert_sender" ON public.messages;
CREATE POLICY "messages_insert_sender" ON public.messages FOR INSERT
TO authenticated WITH CHECK (
  auth.uid() = sender_id
  AND (image_url IS NULL OR split_part(image_url, '/', 1) = auth.uid()::text)
  AND (media_type IS NULL OR media_type IN ('image', 'video', 'file'))
  AND EXISTS (
    SELECT 1
    FROM public.conversations c
    WHERE c.id = messages.conversation_id
      AND (
        auth.uid() = c.user1_id
        OR (auth.uid() = c.user2_id AND public.is_accepted_contact(c.user1_id))
      )
  )
);

DROP POLICY IF EXISTS "messages_update_participants" ON public.messages;
CREATE POLICY "messages_update_participants" ON public.messages FOR UPDATE
TO authenticated USING (
  auth.uid() = sender_id
  OR EXISTS (
    SELECT 1
    FROM public.conversations c
    WHERE c.id = messages.conversation_id
      AND auth.uid() = c.user2_id
      AND public.is_accepted_contact(c.user1_id)
  )
) WITH CHECK (
  (
    auth.uid() = sender_id
    OR EXISTS (
      SELECT 1
      FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND auth.uid() = c.user2_id
        AND public.is_accepted_contact(c.user1_id)
    )
  )
  AND (image_url IS NULL OR split_part(image_url, '/', 1) = sender_id::text)
  AND (media_type IS NULL OR media_type IN ('image', 'video', 'file'))
);

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'message-attachments',
  'message-attachments',
  false,
  26214400,
  ARRAY[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'video/mp4', 'video/webm', 'video/quicktime',
    'application/pdf', 'text/plain', 'application/zip'
  ]::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 26214400,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "message_attachments_read_participants" ON storage.objects;
CREATE POLICY "message_attachments_read_participants"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'message-attachments'
  AND (
    owner = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.messages m
      JOIN public.conversations c ON c.id = m.conversation_id
      WHERE m.image_url = storage.objects.name
        AND (
          auth.uid() = c.user1_id
          OR (auth.uid() = c.user2_id AND public.is_accepted_contact(c.user1_id))
        )
    )
  )
);

DROP POLICY IF EXISTS "message_attachments_owner_upload" ON storage.objects;
CREATE POLICY "message_attachments_owner_upload"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'message-attachments'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "message_attachments_owner_delete" ON storage.objects;
CREATE POLICY "message_attachments_owner_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'message-attachments' AND owner = auth.uid());

UPDATE public.posts
SET expires_at = created_at + interval '36 hours'
WHERE destination = 'story' AND expires_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_posts_expired_stories
  ON public.posts (expires_at)
  WHERE destination = 'story' AND expires_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.cleanup_expired_stories()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.posts
  WHERE destination = 'story'
    AND expires_at IS NOT NULL
    AND expires_at <= now();
END;
$$;

REVOKE EXECUTE ON FUNCTION public.cleanup_expired_stories() FROM PUBLIC, anon, authenticated;

CREATE EXTENSION IF NOT EXISTS pg_cron;

DO $$
DECLARE
  existing_job_id bigint;
BEGIN
  SELECT jobid INTO existing_job_id
  FROM cron.job
  WHERE jobname = 'cleanup-expired-stories'
  LIMIT 1;

  IF existing_job_id IS NOT NULL THEN
    PERFORM cron.unschedule(existing_job_id);
  END IF;

  PERFORM cron.schedule(
    'cleanup-expired-stories',
    '*/15 * * * *',
    'SELECT public.cleanup_expired_stories();'
  );
END $$;
