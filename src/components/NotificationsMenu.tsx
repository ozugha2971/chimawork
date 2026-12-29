import { useEffect, useState } from 'react';
import { Bell, Check, CheckCircle2, Loader2, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import Avatar from './Avatar';

 type NotificationRow = {
  id: string;
  type: string;
  title: string;
  body: string;
  data: { request_id?: string; sender_id?: string; receiver_id?: string; status?: string };
  read_at: string | null;
  created_at: string;
  actor: { full_name: string; avatar_url: string | null; username: string | null } | null;
};

export default function NotificationsMenu() {
  const { profile } = useAuth();
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadNotifications = async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('notifications')
      .select('id, type, title, body, data, read_at, created_at, actor:profiles!notifications_actor_id_fkey(full_name, avatar_url, username)')
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(25);
    setNotifications((data ?? []).map((row) => ({
      ...row,
      actor: Array.isArray(row.actor) ? row.actor[0] ?? null : row.actor,
    })) as NotificationRow[]);
  };

  useEffect(() => {
    if (!profile) return;
    loadNotifications();
    const channel = supabase
      .channel(`notifications-${profile.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${profile.id}`,
      }, (payload) => {
        setNotifications((current) => [payload.new as NotificationRow, ...current].slice(0, 25));
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [profile]);

  const markRead = async (notificationId: string) => {
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', notificationId);
    setNotifications((current) => current.map((notification) => notification.id === notificationId
      ? { ...notification, read_at: new Date().toISOString() }
      : notification));
  };

  const respond = async (notification: NotificationRow, accept: boolean) => {
    const requestId = notification.data?.request_id;
    if (!requestId) return;
    setBusyId(notification.id);
    const { error } = await supabase.rpc('respond_friend_request', {
      p_request_id: requestId,
      p_accept: accept,
    });
    if (!error) await markRead(notification.id);
    setBusyId(null);
  };

  const unreadCount = notifications.filter((notification) => !notification.read_at).length;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((current) => !current)}
        className="relative p-2 rounded-lg text-ink-300 hover:text-gold-300 hover:bg-ink-700/60 transition-colors"
        aria-label="Notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-gold-500 text-ink-900 text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-11 w-[min(22rem,calc(100vw-2rem))] card p-2 shadow-2xl z-50">
          <div className="flex items-center justify-between px-3 py-2 border-b border-gold-500/10">
            <div>
              <p className="font-serif font-semibold text-gold-200">Notifications</p>
              <p className="text-[11px] text-ink-400">Friend requests and updates</p>
            </div>
            {unreadCount > 0 && (
              <button
                onClick={() => Promise.all(notifications.filter((notification) => !notification.read_at).map((notification) => markRead(notification.id)))}
                className="text-[11px] text-ink-400 hover:text-gold-300 flex items-center gap-1"
              >
                <Check className="w-3 h-3" /> Mark all read
              </button>
            )}
          </div>
          <div className="max-h-[24rem] overflow-y-auto scrollbar-thin">
            {notifications.length === 0 ? (
              <p className="text-sm text-ink-400 text-center py-8">You're all caught up.</p>
            ) : notifications.map((notification) => {
              const isRequest = notification.type === 'friend_request' && !notification.read_at;
              return (
                <div key={notification.id} className={`p-3 rounded-lg mt-1 ${notification.read_at ? '' : 'bg-gold-500/5'}`}>
                  <div className="flex gap-3">
                    {notification.actor ? (
                      <Avatar name={notification.actor.full_name} id={notification.actor.username ?? notification.id} size="sm" avatarUrl={notification.actor.avatar_url} />
                    ) : <CheckCircle2 className="w-5 h-5 text-gold-400 mt-1" />}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gold-200">{notification.title}</p>
                      <p className="text-xs text-ink-300 mt-0.5">{notification.body}</p>
                      {isRequest && (
                        <div className="flex gap-2 mt-3">
                          <button
                            onClick={() => respond(notification, true)}
                            disabled={busyId === notification.id}
                            className="btn-gold text-xs px-3 py-1.5 flex items-center gap-1 disabled:opacity-50"
                          >
                            {busyId === notification.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                            Accept
                          </button>
                          <button
                            onClick={() => respond(notification, false)}
                            disabled={busyId === notification.id}
                            className="btn-ghost text-xs px-3 py-1.5 flex items-center gap-1 disabled:opacity-50"
                          >
                            <X className="w-3 h-3" /> Decline
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
