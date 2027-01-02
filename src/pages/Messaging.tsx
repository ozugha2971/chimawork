import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, Loader2, Phone, Video, Plus, Search, ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { formatTime } from '../lib/utils';
import Avatar from '../components/Avatar';
import CallModal, { type CallType } from '../components/CallModal';

type ContactProfile = {
  id: string;
  full_name: string;
  username: string | null;
  avatar_url: string | null;
};

type FriendRequest = {
  sender_id: string;
  receiver_id: string;
  status: 'pending' | 'accepted' | 'declined';
};

type Conversation = {
  id: string;
  user1_id: string;
  user2_id: string;
  is_group: boolean;
  created_at: string;
  other: ContactProfile;
  relationship: 'accepted' | 'pending_sent';
};

type Message = {
  id: string;
  sender_id: string;
  content: string | null;
  created_at: string;
  sender: { full_name: string; avatar_url: string | null } | null;
};

type CallTarget = ContactProfile & { type: CallType };

export default function Messaging({ onDetailChange }: { onDetailChange?: (open: boolean) => void }) {
  const { profile } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [connections, setConnections] = useState<FriendRequest[]>([]);
  const [availableUsers, setAvailableUsers] = useState<ContactProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [error, setError] = useState('');
  const [callTarget, setCallTarget] = useState<CallTarget | null>(null);
  const [incomingCall, setIncomingCall] = useState<CallTarget | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const loadConnections = async () => {
    if (!profile) return [];
    const { data } = await supabase
      .from('friend_requests')
      .select('sender_id, receiver_id, status')
      .or(`sender_id.eq.${profile.id},receiver_id.eq.${profile.id}`);
    const next = (data ?? []) as FriendRequest[];
    setConnections(next);
    return next;
  };

  const loadConversations = async () => {
    if (!profile) return;
    const requests = await loadConnections();
    const { data, error: conversationError } = await supabase
      .from('conversations')
      .select('id, user1_id, user2_id, is_group, created_at')
      .or(`user1_id.eq.${profile.id},user2_id.eq.${profile.id}`)
      .order('created_at', { ascending: false });
    if (conversationError) {
      setError('Could not load conversations right now.');
      setLoading(false);
      return;
    }

    const rows = data ?? [];
    const otherIds = rows.map((conversation) => conversation.user1_id === profile.id ? conversation.user2_id : conversation.user1_id);
    const { data: profiles } = otherIds.length
      ? await supabase.from('profiles').select('id, full_name, username, avatar_url').in('id', otherIds)
      : { data: [] as ContactProfile[] };
    const profileMap = new Map((profiles ?? []).map((item) => [item.id, item as ContactProfile]));

    const next = rows.map((conversation) => {
      const otherId = conversation.user1_id === profile.id ? conversation.user2_id : conversation.user1_id;
      const request = requests.find((item) => item.sender_id === otherId || item.receiver_id === otherId);
      const other = profileMap.get(otherId);
      if (!other || !request) return null;
      const relationship = request.status === 'accepted'
        ? 'accepted'
        : request.status === 'pending' && request.sender_id === profile.id
          ? 'pending_sent'
          : null;
      if (!relationship) return null;
      return { ...conversation, other, relationship } as Conversation;
    }).filter(Boolean) as Conversation[];

    setConversations(next);
    if (activeId && !next.some((conversation) => conversation.id === activeId)) setActiveId(null);
    setLoading(false);
  };

  useEffect(() => {
    loadConversations();
  }, [profile]);

  useEffect(() => {
    if (!profile) return;
    let active = true;

    const showIncomingCall = async (callerId: string, callType: string) => {
      const { data: caller } = await supabase
        .from('profiles')
        .select('id, full_name, username, avatar_url')
        .eq('id', callerId)
        .maybeSingle();
      if (!active || !caller) return;
      setIncomingCall({
        ...(caller as ContactProfile),
        type: callType === 'video' ? 'video' : 'audio',
      });
    };

    const loadPendingCall = async () => {
      const { data } = await supabase
        .from('call_signals')
        .select('caller_id, call_type')
        .eq('target_id', profile.id)
        .eq('message_type', 'offer')
        .gt('created_at', new Date(Date.now() - 90_000).toISOString())
        .order('created_at', { ascending: false })
        .limit(1);
      const offer = data?.[0];
      if (offer) await showIncomingCall(offer.caller_id, offer.call_type);
    };

    loadPendingCall();
    const channel = supabase
      .channel(`incoming-calls-${profile.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'call_signals',
        filter: `target_id=eq.${profile.id}`,
      }, (payload) => {
        const row = payload.new as { caller_id: string; message_type: string; call_type: string };
        if (row.message_type === 'offer') void showIncomingCall(row.caller_id, row.call_type);
      })
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [profile]);

  useEffect(() => {
    onDetailChange?.(Boolean(activeId));
    if (!activeId) {
      setMessages([]);
      return;
    }
    supabase
      .from('messages')
      .select('id, sender_id, content, created_at, sender:profiles!messages_sender_id_fkey(full_name, avatar_url)')
      .eq('conversation_id', activeId)
      .order('created_at', { ascending: true })
      .limit(100)
      .then(({ data }) => setMessages((data ?? []).map((row) => ({
        ...row,
        sender: Array.isArray(row.sender) ? row.sender[0] ?? null : row.sender,
      })) as Message[]));
  }, [activeId, onDetailChange]);

  useEffect(() => {
    if (!profile) return;
    let mounted = true;
    const channel = supabase
      .channel(`messages-inbox-${profile.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
      }, (payload) => {
        const row = payload.new as { id: string; conversation_id: string; sender_id: string; content: string | null; created_at: string };
        let knownConversation = false;
        setConversations((current) => {
          const conversation = current.find((item) => item.id === row.conversation_id);
          if (!conversation) return current;
          knownConversation = true;
          return [conversation, ...current.filter((item) => item.id !== row.conversation_id)];
        });
        if (!knownConversation) {
          void loadConversations();
        }
        if (row.conversation_id !== activeId) return;
        const message: Message = { ...row, sender: null };
        setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]);
        void supabase.from('profiles').select('full_name, avatar_url').eq('id', row.sender_id).maybeSingle().then(({ data }) => {
          if (!mounted || !data) return;
          setMessages((current) => current.map((item) => item.id === row.id ? { ...item, sender: data } : item));
        });
      })
      .subscribe();
    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [profile?.id, activeId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async () => {
    if (!text.trim() || !activeId || !profile) return;
    const content = text.trim();
    setText('');
    const { error: sendError } = await supabase.from('messages').insert({ conversation_id: activeId, content });
    if (sendError) {
      setText(content);
      setError('Could not send that message right now.');
    }
  };

  const loadAvailableUsers = async () => {
    if (!profile) return;
    setShowNew(true);
    setLoadingUsers(true);
    const requests = connections.length ? connections : await loadConnections();
    const eligibleIds = requests
      .filter((request) => request.status === 'accepted' || (request.status === 'pending' && request.sender_id === profile.id))
      .map((request) => request.sender_id === profile.id ? request.receiver_id : request.sender_id);
    if (!eligibleIds.length) {
      setAvailableUsers([]);
      setLoadingUsers(false);
      return;
    }
    const { data } = await supabase.from('profiles').select('id, full_name, username, avatar_url').in('id', eligibleIds);
    setAvailableUsers((data ?? []) as ContactProfile[]);
    setLoadingUsers(false);
  };

  const startConversation = async (otherUserId: string) => {
    if (!profile) return;
    setError('');
    const { data, error: startError } = await supabase.rpc('get_or_create_dm', {
      user_a: profile.id,
      user_b: otherUserId,
    });
    if (startError || !data) {
      setError('You can message this person after your connection is accepted.');
    } else {
      await loadConversations();
      setActiveId(data as string);
    }
    setShowNew(false);
  };

  const acceptIncomingCall = () => {
    if (!incomingCall) return;
    setCallTarget(incomingCall);
    setIncomingCall(null);
  };

  const declineIncomingCall = async () => {
    if (!incomingCall || !profile) return;
    await supabase.from('call_signals').insert({
      caller_id: profile.id,
      target_id: incomingCall.id,
      message_type: 'call-reject',
      data: '',
      call_type: incomingCall.type,
    });
    setIncomingCall(null);
  };

  const activeConversation = conversations.find((conversation) => conversation.id === activeId) ?? null;
  const filteredConversations = conversations.filter((conversation) =>
    !search || conversation.other.full_name.toLowerCase().includes(search.toLowerCase()) || conversation.other.username?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <MessageSquare className="w-7 h-7 text-gold-400" />
          <div>
            <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">Chat</h1>
            <p className="text-sm text-ink-400 mt-1">Chat and call after a connection is accepted.</p>
          </div>
        </div>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="card overflow-hidden grid lg:grid-cols-3 h-[calc(100vh-12rem)]">
        <div className="border-r border-gold-500/10 flex flex-col">
          <div className="p-3 border-b border-gold-500/10 flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-500" />
              <input className="input-field pl-10 py-2" placeholder="Search chats..." value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
            <button onClick={loadAvailableUsers} className="btn-ghost px-3" aria-label="Start a conversation"><Plus className="w-4 h-4" /></button>
          </div>
          <div className="flex-1 overflow-y-auto scrollbar-thin">
            {loading ? (
              <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 text-gold-400 animate-spin" /></div>
            ) : filteredConversations.length === 0 ? (
              <div className="text-center px-6 py-10">
                <MessageSquare className="w-7 h-7 text-gold-400 mx-auto mb-3" />
                <p className="text-sm text-ink-300">No conversations yet.</p>
                <p className="text-xs text-ink-500 mt-1">Accept a request or use the plus button to message a connection.</p>
              </div>
            ) : filteredConversations.map((conversation) => (
              <button
                key={conversation.id}
                onClick={() => setActiveId(conversation.id)}
                className={`w-full p-3 flex items-center gap-3 border-b border-gold-500/5 transition-colors ${activeId === conversation.id ? 'bg-gold-500/10' : 'hover:bg-ink-700/40'}`}
              >
                <Avatar name={conversation.other.full_name} id={conversation.other.id} size="md" avatarUrl={conversation.other.avatar_url} />
                <div className="text-left min-w-0 flex-1">
                  <p className="font-medium text-gold-200 text-sm truncate">{conversation.other.full_name}</p>
                  <p className="text-xs text-ink-400">{conversation.relationship === 'pending_sent' ? 'Pending friend request' : 'Connected'}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 flex flex-col">
          {activeConversation ? (
            <>
              <div className="p-3 border-b border-gold-500/10 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar name={activeConversation.other.full_name} id={activeConversation.other.id} size="sm" avatarUrl={activeConversation.other.avatar_url} />
                  <div>
                    <p className="font-medium text-gold-200">{activeConversation.other.full_name}</p>
                    <p className="text-xs text-ink-400">{activeConversation.relationship === 'pending_sent' ? 'Waiting for them to accept' : 'Connected'}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => activeConversation.relationship === 'accepted' && setCallTarget({ ...activeConversation.other, type: 'audio' })}
                    disabled={activeConversation.relationship !== 'accepted'}
                    className="btn-ghost px-3 py-2 disabled:opacity-40"
                    title={activeConversation.relationship !== 'accepted' ? 'Calls unlock after the request is accepted' : 'Start audio call'}
                  ><Phone className="w-4 h-4" /></button>
                  <button
                    onClick={() => activeConversation.relationship === 'accepted' && setCallTarget({ ...activeConversation.other, type: 'video' })}
                    disabled={activeConversation.relationship !== 'accepted'}
                    className="btn-ghost px-3 py-2 disabled:opacity-40"
                    title={activeConversation.relationship !== 'accepted' ? 'Calls unlock after the request is accepted' : 'Start video call'}
                  ><Video className="w-4 h-4" /></button>
                </div>
              </div>
              {activeConversation.relationship === 'pending_sent' && (
                <div className="px-4 py-3 bg-gold-500/5 border-b border-gold-500/10 flex items-center gap-2 text-xs text-gold-200">
                  <ShieldCheck className="w-4 h-4 text-gold-400 shrink-0" />
                  You can send messages now. They will appear for the other person after they accept your request.
                </div>
              )}
              <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-3">
                {messages.length === 0 ? (
                  <p className="text-sm text-ink-300 text-center py-8">No messages yet. Say hello!</p>
                ) : messages.map((message) => {
                  const mine = message.sender_id === profile?.id;
                  return (
                    <div key={message.id} className={`flex gap-2 ${mine ? 'justify-end' : ''}`}>
                      {!mine && <Avatar name={message.sender?.full_name ?? '?'} id={message.sender_id} size="sm" avatarUrl={message.sender?.avatar_url || null} />}
                      <div className={`max-w-[70%] rounded-2xl px-4 py-2 ${mine ? 'bg-gradient-to-br from-gold-300 to-gold-500 text-ink-900' : 'bg-ink-700 text-ink-100'}`}>
                        {!mine && <p className="text-xs font-medium opacity-70 mb-0.5">{message.sender?.full_name}</p>}
                        <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                        <p className={`text-[10px] mt-1 ${mine ? 'text-ink-700' : 'text-ink-400'}`}>{formatTime(message.created_at)}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>
              <div className="p-3 border-t border-gold-500/10 flex gap-2">
                <input className="input-field" placeholder="Type a message..." value={text} onChange={(event) => setText(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && sendMessage()} />
                <button onClick={sendMessage} disabled={!text.trim()} className="btn-gold px-4 disabled:opacity-50"><Send className="w-4 h-4" /></button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center"><p className="text-ink-300">Select a conversation</p></div>
          )}
        </div>
      </div>

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={() => setShowNew(false)}>
          <div className="card p-5 w-full max-w-md max-h-[70vh] overflow-y-auto" onClick={(event) => event.stopPropagation()}>
            <h2 className="text-lg font-serif font-bold text-gold-300 mb-1">Your connections</h2>
            <p className="text-xs text-ink-400 mb-4">Only accepted contacts appear here.</p>
            {loadingUsers ? <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 text-gold-400 animate-spin" /></div> : availableUsers.length === 0 ? (
              <p className="text-sm text-ink-400 text-center py-8">No connections available yet. Add someone from Friends first.</p>
            ) : availableUsers.map((user) => {
              const request = connections.find((item) => item.sender_id === user.id || item.receiver_id === user.id);
              return (
                <button key={user.id} onClick={() => startConversation(user.id)} className="flex items-center gap-3 w-full p-2 rounded-lg hover:bg-ink-700/40">
                  <Avatar name={user.full_name} id={user.id} size="sm" avatarUrl={user.avatar_url} />
                  <div className="text-left">
                    <p className="text-sm font-medium text-gold-200">{user.full_name}</p>
                    <p className="text-xs text-ink-400">{request?.status === 'accepted' ? 'Connected' : 'Pending request'}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {incomingCall && !callTarget && (
        <div className="fixed inset-0 z-[55] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-sm p-6 text-center">
            <Avatar name={incomingCall.full_name} id={incomingCall.id} size="xl" avatarUrl={incomingCall.avatar_url} />
            <p className="mt-4 text-xl font-serif font-semibold text-gold-300">{incomingCall.full_name}</p>
            <p className="mt-1 text-sm text-ink-300">Incoming {incomingCall.type} call</p>
            <div className="mt-6 flex justify-center gap-3">
              <button type="button" onClick={declineIncomingCall} className="btn-danger px-5">Decline</button>
              <button type="button" onClick={acceptIncomingCall} className="btn-gold px-5">Answer</button>
            </div>
          </div>
        </div>
      )}
      {callTarget && <CallModal name={callTarget.full_name} userId={callTarget.id} avatarUrl={callTarget.avatar_url} callType={callTarget.type} onClose={() => setCallTarget(null)} />}
    </div>
  );
}
