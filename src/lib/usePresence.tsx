import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from './supabase';
import { useAuth } from './auth';

type PresenceMap = Record<string, boolean>;

type PresenceContextType = {
  onlineUsers: PresenceMap;
};

const PresenceContext = createContext<PresenceContextType>({ onlineUsers: {} });

export function PresenceProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const [onlineUsers, setOnlineUsers] = useState<PresenceMap>({});

  useEffect(() => {
    if (!profile) return;

    const channel = supabase.channel('presence-bloodline', {
      config: { presence: { key: profile.id } },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const map: PresenceMap = {};
        Object.keys(state).forEach((key) => {
          map[key] = true;
        });
        setOnlineUsers(map);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ user_id: profile.id, online_at: new Date().toISOString() });
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile]);

  return <PresenceContext.Provider value={{ onlineUsers }}>{children}</PresenceContext.Provider>;
}

export function usePresence() {
  return useContext(PresenceContext);
}
