/*
# Enable realtime message delivery

1. Plain-English summary
Turns on Supabase realtime delivery for new direct messages. The existing
Messaging screen already subscribes to message inserts; this publication entry
allows that subscription to receive them immediately.

2. Modified database publication
- `supabase_realtime`
  - Adds `public.messages` to the publication.

3. Security
- No table permissions or RLS policies are loosened.
- Realtime continues to deliver only rows the authenticated client is allowed
to receive through the existing messages policies.

4. Important notes
- Idempotent: the table is added only when it is not already present.
- No message data is changed or removed.
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
  END IF;
END $$;
