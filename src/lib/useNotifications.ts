import { useEffect, useRef } from 'react';
import { supabase } from './supabase';
import { useAuth } from './auth';

export function useNotifications() {
  const { profile } = useAuth();
  const notifiedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!profile) return;

    // Request notification permission
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }

    // Listen for new messages
    const messageChannel = supabase
      .channel('notif-messages')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        async (payload) => {
          const msg = payload.new as { sender_id: string; content: string; conversation_id: string };
          if (msg.sender_id === profile.id) return;
          if (notifiedRef.current.has(msg.conversation_id + msg.content)) return;
          notifiedRef.current.add(msg.conversation_id + msg.content);

          const { data: sender } = await supabase
            .from('profiles')
            .select('full_name')
            .eq('id', msg.sender_id)
            .maybeSingle();

          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(`${sender?.full_name ?? 'Someone'} sent a message`, {
              body: msg.content.slice(0, 80),
              icon: '/favicon.svg',
              tag: msg.conversation_id,
            });
          }
        }
      )
      .subscribe();

    // Listen for incoming calls
    const callChannel = supabase
      .channel('notif-calls')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'call_signals', filter: `target_id=eq.${profile.id}` },
        (payload) => {
          const row = payload.new as { caller_id: string; message_type: string };
          if (row.message_type === 'offer' && row.caller_id !== profile.id) {
            if ('Notification' in window && Notification.permission === 'granted') {
              new Notification('Incoming call', {
                body: 'Someone is calling you on BLOODLINE',
                icon: '/favicon.svg',
                tag: 'incoming-call',
              });
            }
          }
        }
      )
      .subscribe();

    // Listen for new events
    const eventChannel = supabase
      .channel('notif-events')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'events' },
        (payload) => {
          const event = payload.new as { title: string; created_by: string };
          if (event.created_by === profile.id) return;
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('New event created', {
              body: event.title,
              icon: '/favicon.svg',
              tag: event.title,
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(messageChannel);
      supabase.removeChannel(callChannel);
      supabase.removeChannel(eventChannel);
    };
  }, [profile]);
}
