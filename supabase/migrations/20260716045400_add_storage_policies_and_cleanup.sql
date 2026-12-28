
-- Storage policies for photos bucket
CREATE POLICY "photos_public_read" ON storage.objects FOR SELECT
  TO authenticated USING (bucket_id = 'photos');

CREATE POLICY "photos_authenticated_upload" ON storage.objects FOR INSERT
  TO authenticated WITH CHECK (bucket_id = 'photos');

CREATE POLICY "photos_owner_delete" ON storage.objects FOR DELETE
  TO authenticated USING (bucket_id = 'photos' AND owner = auth.uid());

-- Auto-clean old call signals (older than 5 minutes)
CREATE OR REPLACE FUNCTION cleanup_old_call_signals()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  DELETE FROM call_signals WHERE created_at < now() - interval '5 minutes';
END;
$$;

-- Run cleanup periodically via a scheduled trigger (pg_cron if available)
-- Manual cleanup can also be done by the app
