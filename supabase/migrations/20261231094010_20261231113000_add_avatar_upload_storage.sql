/*
# Add avatar upload storage

1. Plain-English summary
Replaces pasted avatar links with an in-app photo picker. Profile photos are
stored in a dedicated public avatar bucket because avatars are intentionally
shown beside public profiles, Bloody videos, stories, and friend cards.

2. Storage changes
- Creates the `avatars` bucket if it does not exist.
- Avatar objects use an authenticated user's folder as their first path
  segment, such as `<user-id>/avatar-<random-id>.jpg`.

3. Security
- Authenticated users may read avatar objects so profile photos render across
  the social app.
- Authenticated users may upload only inside their own user folder.
- Authenticated users may delete only objects inside their own user folder.
- The bucket is public for image delivery; database ownership and upload/delete
  rules still prevent another account from writing or removing a user's file.

4. Important notes
- Idempotent bucket insert and policy replacement.
- Existing profile avatar URLs remain unchanged.
- The client applies the selected visual filter before uploading the new photo.
*/

INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "avatars_authenticated_read" ON storage.objects;
CREATE POLICY "avatars_authenticated_read"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "avatars_owner_upload" ON storage.objects;
CREATE POLICY "avatars_owner_upload"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "avatars_owner_delete" ON storage.objects;
CREATE POLICY "avatars_owner_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
