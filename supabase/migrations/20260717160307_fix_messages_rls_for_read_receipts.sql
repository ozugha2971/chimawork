
-- Fix: Allow conversation participants (not just sender) to update messages (for read receipts)
DROP POLICY IF EXISTS messages_update_own_read ON messages;

CREATE POLICY messages_update_participants ON messages FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM conversations c
      WHERE c.id = messages.conversation_id
      AND (c.user1_id = auth.uid() OR c.user2_id = auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM conversations c
      WHERE c.id = messages.conversation_id
      AND (c.user1_id = auth.uid() OR c.user2_id = auth.uid())
    )
  );

-- Fix: Allow conversation participants to delete messages (for their own messages)
CREATE POLICY messages_delete_own ON messages FOR DELETE
  TO authenticated
  USING (auth.uid() = sender_id);
