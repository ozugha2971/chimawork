/*
# Add friend requests and private contact access

1. New Tables
- `friend_requests` stores one connection request per user pair, including pending, accepted, and declined states.
- `notifications` stores private in-app alerts for the recipient, including friend request and response events.

2. New Columns
- `notifications.actor_id` identifies the profile that caused the notification.
- `notifications.type`, `title`, `body`, `data`, and `read_at` support private notification display and acknowledgement.
- `call_signals.call_type` records whether a signal belongs to an audio or video call.

3. Access Rules
- Friend requests are readable only by the sender and receiver. Only the receiver can respond, and request creation and responses go through authenticated database functions.
- Notifications are readable and markable only by their recipient.
- A sender may create and read their own pending direct-message thread, but the receiver cannot read it until the request is accepted.
- Calls and call signals require an accepted friendship.

4. Functions
- `send_friend_request` atomically creates or reopens a request for the authenticated sender.
- `respond_friend_request` lets only the request receiver accept or decline a pending request.
- `get_or_create_dm` creates or returns a direct-message thread only for accepted contacts or the sender of a pending request.

5. Triggers
- A friend request creates a private notification for the receiver.
- An accepted or declined request creates a private response notification for the sender.

6. Important Notes
- Existing profile, conversation, message, and call data is preserved.
- Anonymous access is removed from the newly protected contact and communication surfaces.
*/

CREATE TABLE IF NOT EXISTS public.friend_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  CHECK (sender_id <> receiver_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS friend_requests_pair_key
  ON public.friend_requests (LEAST(sender_id, receiver_id), GREATEST(sender_id, receiver_id));
CREATE INDEX IF NOT EXISTS friend_requests_receiver_status_idx
  ON public.friend_requests (receiver_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS friend_requests_sender_status_idx
  ON public.friend_requests (sender_id, status, created_at DESC);

ALTER TABLE public.friend_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "friend_requests_select_participants" ON public.friend_requests;
CREATE POLICY "friend_requests_select_participants" ON public.friend_requests FOR SELECT
TO authenticated USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

DROP POLICY IF EXISTS "friend_requests_insert_sender" ON public.friend_requests;
CREATE POLICY "friend_requests_insert_sender" ON public.friend_requests FOR INSERT
TO authenticated WITH CHECK (auth.uid() = sender_id AND sender_id <> receiver_id);

DROP POLICY IF EXISTS "friend_requests_update_receiver" ON public.friend_requests;
CREATE POLICY "friend_requests_update_receiver" ON public.friend_requests FOR UPDATE
TO authenticated
USING (auth.uid() = receiver_id AND status = 'pending')
WITH CHECK (auth.uid() = receiver_id AND status IN ('accepted', 'declined'));

DROP POLICY IF EXISTS "friend_requests_delete_sender" ON public.friend_requests;
CREATE POLICY "friend_requests_delete_sender" ON public.friend_requests FOR DELETE
TO authenticated USING (auth.uid() = sender_id AND status = 'pending');

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notifications_user_created_idx
  ON public.notifications (user_id, created_at DESC);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own" ON public.notifications FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_insert_own" ON public.notifications;
CREATE POLICY "notifications_insert_own" ON public.notifications FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own" ON public.notifications FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_delete_own" ON public.notifications;
CREATE POLICY "notifications_delete_own" ON public.notifications FOR DELETE
TO authenticated USING (auth.uid() = user_id);

ALTER TABLE public.call_signals ADD COLUMN IF NOT EXISTS call_type text NOT NULL DEFAULT 'audio';
ALTER TABLE public.call_signals DROP CONSTRAINT IF EXISTS call_signals_call_type_check;
ALTER TABLE public.call_signals ADD CONSTRAINT call_signals_call_type_check CHECK (call_type IN ('audio', 'video'));

CREATE UNIQUE INDEX IF NOT EXISTS conversation_members_pair_key
  ON public.conversation_members (conversation_id, user_id);

CREATE OR REPLACE FUNCTION public.is_accepted_contact(p_other_user uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.friend_requests
    WHERE status = 'accepted'
      AND ((sender_id = auth.uid() AND receiver_id = p_other_user)
        OR (sender_id = p_other_user AND receiver_id = auth.uid()))
  );
$$;

CREATE OR REPLACE FUNCTION public.send_friend_request(p_receiver_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request_id uuid;
  v_existing public.friend_requests;
BEGIN
  IF auth.uid() IS NULL OR p_receiver_id IS NULL OR p_receiver_id = auth.uid() THEN
    RAISE EXCEPTION 'invalid friend request';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_receiver_id) THEN
    RAISE EXCEPTION 'invalid friend request';
  END IF;

  SELECT * INTO v_existing
  FROM public.friend_requests
  WHERE LEAST(sender_id, receiver_id) = LEAST(auth.uid(), p_receiver_id)
    AND GREATEST(sender_id, receiver_id) = GREATEST(auth.uid(), p_receiver_id)
  FOR UPDATE;

  IF v_existing.status = 'accepted' THEN
    RAISE EXCEPTION 'already connected';
  END IF;

  IF v_existing.status = 'pending' THEN
    IF v_existing.sender_id = auth.uid() THEN
      RETURN v_existing.id;
    END IF;
    RAISE EXCEPTION 'request already pending';
  END IF;

  IF v_existing.id IS NULL THEN
    INSERT INTO public.friend_requests (sender_id, receiver_id, status)
    VALUES (auth.uid(), p_receiver_id, 'pending')
    RETURNING id INTO v_request_id;
  ELSE
    UPDATE public.friend_requests
    SET sender_id = auth.uid(), receiver_id = p_receiver_id, status = 'pending', responded_at = NULL, created_at = now()
    WHERE id = v_existing.id
    RETURNING id INTO v_request_id;
  END IF;

  RETURN v_request_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_friend_request(p_request_id uuid, p_accept boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.friend_requests
  SET status = CASE WHEN p_accept THEN 'accepted' ELSE 'declined' END,
      responded_at = now()
  WHERE id = p_request_id
    AND receiver_id = auth.uid()
    AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'friend request unavailable';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_or_create_dm(user_a uuid, user_b uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_conversation_id uuid;
  v_is_accepted boolean;
  v_is_sender_pending boolean;
BEGIN
  IF auth.uid() IS NULL OR user_a IS NULL OR user_b IS NULL OR user_a = user_b THEN
    RAISE EXCEPTION 'invalid conversation';
  END IF;

  IF auth.uid() <> user_a AND auth.uid() <> user_b THEN
    RAISE EXCEPTION 'not authorized';
  END IF;

  v_is_accepted := public.is_accepted_contact(user_b);
  v_is_sender_pending := EXISTS (
    SELECT 1 FROM public.friend_requests
    WHERE sender_id = auth.uid() AND receiver_id = user_b AND status = 'pending'
  );

  IF NOT v_is_accepted AND NOT v_is_sender_pending THEN
    RAISE EXCEPTION 'connection required';
  END IF;

  SELECT id INTO v_conversation_id
  FROM public.conversations
  WHERE LEAST(user1_id, user2_id) = LEAST(user_a, user_b)
    AND GREATEST(user1_id, user2_id) = GREATEST(user_a, user_b)
  LIMIT 1;

  IF v_conversation_id IS NULL THEN
    INSERT INTO public.conversations (user1_id, user2_id, is_group)
    VALUES (user_a, user_b, false)
    RETURNING id INTO v_conversation_id;

    INSERT INTO public.conversation_members (conversation_id, user_id)
    VALUES (v_conversation_id, user_a), (v_conversation_id, user_b)
    ON CONFLICT (conversation_id, user_id) DO NOTHING;
  END IF;

  RETURN v_conversation_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_friend_request_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
    INSERT INTO public.notifications (user_id, actor_id, type, title, body, data)
    VALUES (
      NEW.receiver_id,
      NEW.sender_id,
      'friend_request',
      'New friend request',
      'Someone wants to connect with you on BLOODLINE.',
      jsonb_build_object('request_id', NEW.id, 'sender_id', NEW.sender_id)
    );
  ELSIF TG_OP = 'UPDATE' AND OLD.status = 'pending' AND NEW.status IN ('accepted', 'declined') THEN
    INSERT INTO public.notifications (user_id, actor_id, type, title, body, data)
    VALUES (
      NEW.sender_id,
      NEW.receiver_id,
      'friend_request_response',
      CASE WHEN NEW.status = 'accepted' THEN 'Friend request accepted' ELSE 'Friend request declined' END,
      CASE WHEN NEW.status = 'accepted' THEN 'You can now message and call each other.' ELSE 'The friend request was declined.' END,
      jsonb_build_object('request_id', NEW.id, 'receiver_id', NEW.receiver_id, 'status', NEW.status)
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS friend_request_notification_trigger ON public.friend_requests;
CREATE TRIGGER friend_request_notification_trigger
AFTER INSERT OR UPDATE OF status ON public.friend_requests
FOR EACH ROW EXECUTE FUNCTION public.notify_friend_request_event();

DROP POLICY IF EXISTS "conversations_select_participants" ON public.conversations;
CREATE POLICY "conversations_select_participants" ON public.conversations FOR SELECT
TO authenticated USING (
  auth.uid() = user1_id
  OR (auth.uid() = user2_id AND public.is_accepted_contact(user1_id))
);

DROP POLICY IF EXISTS "conversations_insert_participant" ON public.conversations;
CREATE POLICY "conversations_insert_participant" ON public.conversations FOR INSERT
TO authenticated WITH CHECK (
  auth.uid() = user1_id
  AND (public.is_accepted_contact(user2_id) OR EXISTS (
    SELECT 1 FROM public.friend_requests
    WHERE sender_id = auth.uid() AND receiver_id = user2_id AND status = 'pending'
  ))
);

DROP POLICY IF EXISTS "messages_select_participants" ON public.messages;
CREATE POLICY "messages_select_participants" ON public.messages FOR SELECT
TO authenticated USING (
  auth.uid() = sender_id
  OR EXISTS (
    SELECT 1 FROM public.conversations c
    WHERE c.id = messages.conversation_id
      AND auth.uid() = c.user2_id
      AND public.is_accepted_contact(c.user1_id)
  )
);

DROP POLICY IF EXISTS "messages_insert_sender" ON public.messages;
CREATE POLICY "messages_insert_sender" ON public.messages FOR INSERT
TO authenticated WITH CHECK (
  auth.uid() = sender_id
  AND EXISTS (
    SELECT 1 FROM public.conversations c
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
    SELECT 1 FROM public.conversations c
    WHERE c.id = messages.conversation_id
      AND auth.uid() = c.user2_id
      AND public.is_accepted_contact(c.user1_id)
  )
) WITH CHECK (
  auth.uid() = sender_id
  OR EXISTS (
    SELECT 1 FROM public.conversations c
    WHERE c.id = messages.conversation_id
      AND auth.uid() = c.user2_id
      AND public.is_accepted_contact(c.user1_id)
  )
);

DROP POLICY IF EXISTS "call_signals_select" ON public.call_signals;
CREATE POLICY "call_signals_select" ON public.call_signals FOR SELECT
TO authenticated USING (
  (auth.uid() = caller_id OR auth.uid() = target_id)
  AND public.is_accepted_contact(CASE WHEN auth.uid() = caller_id THEN target_id ELSE caller_id END)
);

DROP POLICY IF EXISTS "call_signals_insert" ON public.call_signals;
CREATE POLICY "call_signals_insert" ON public.call_signals FOR INSERT
TO authenticated WITH CHECK (
  auth.uid() = caller_id AND public.is_accepted_contact(target_id)
);

REVOKE ALL ON public.friend_requests, public.notifications, public.conversations, public.messages, public.conversation_members, public.call_signals FROM anon;
GRANT SELECT ON public.friend_requests TO authenticated;
GRANT SELECT, UPDATE ON public.notifications TO authenticated;
GRANT SELECT ON public.conversations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.messages TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.call_signals TO authenticated;
GRANT SELECT ON public.conversation_members TO authenticated;

REVOKE EXECUTE ON FUNCTION public.is_accepted_contact(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.send_friend_request(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.respond_friend_request(uuid, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_or_create_dm(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_accepted_contact(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_friend_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_friend_request(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_or_create_dm(uuid, uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.notify_friend_request_event() FROM PUBLIC, anon, authenticated;
