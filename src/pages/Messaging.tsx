import { useEffect, useState, useRef } from 'react';
import { MessageSquare, Send, Loader2, Phone, Video, Plus, Search } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { formatTime } from '../lib/utils';
import Avatar from '../components/Avatar';

type Conversation = { id: string; is_group: boolean; name: string | null; created_at: string };
type Message = { id: string; sender_id: string; content: string | null; created_at: string; sender: { full_name: string; avatar_url: string | null } | null };

export default function Messaging() {
  const { profile } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profile) return;
    supabase
      .from('conversation_members')
      .select('conversation:conversations(*)')
      .eq('user_id', profile.id)
      .then(({ data }) => {
        if (data) {
          const convos = data.map((d: any) => d.conversation).filter(Boolean);
          setConversations(convos);
          if (convos.length > 0 && !activeId) setActiveId(convos[0].id);
        }
        setLoading(false);
      });
  }, [profile]);

  useEffect(() => {
    if (!activeId) return;
    supabase
      .from('messages')
      .select('id, sender_id, content, created_at, sender:profiles!messages_sender_id_fkey(full_name, avatar_url)')
      .eq('conversation_id', activeId)
      .order('created_at', { ascending: true })
      .limit(100)
      .then(({ data }) => {
        if (data) setMessages(data as any[]);
      });

    const channel = supabase
      .channel(`messages-${activeId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${activeId}`,
      }, (payload) => {
        setMessages((prev) => [...prev, payload.new as Message]);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [activeId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async () => {
    if (!text.trim() || !activeId || !profile) return;
    const msg = { conversation_id: activeId, sender_id: profile.id, content: text.trim() };
    setText('');
    await supabase.from('messages').insert(msg);
  };

  const startConversation = async (otherUserId: string) => {
    if (!profile) return;
    const { data: existing } = await supabase.rpc('get_or_create_dm', {
      user_a: profile.id,
      user_b: otherUserId,
    });
    if (existing) {
      const { data: convo } = await supabase.from('conversations').select('*').eq('id', existing).single();
      if (convo) {
        setConversations((prev) => prev.some((c) => c.id === convo.id) ? prev : [...prev, convo]);
        setActiveId(convo.id);
      }
    }
    setShowNew(false);
  };

  const filteredConvos = conversations.filter((c) =>
    !search || (c.name || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <MessageSquare className="w-7 h-7 text-gold-400" />
          <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">Messaging</h1>
        </div>
      </div>

      <div className="card overflow-hidden grid lg:grid-cols-3 h-[calc(100vh-12rem)]">
        {/* Conversation list */}
        <div className="border-r border-gold-500/10 flex flex-col">
          <div className="p-3 border-b border-gold-500/10 flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-500" />
              <input
                className="input-field pl-10 py-2"
                placeholder="Search..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button onClick={() => { setShowNew(true); supabase.from('profiles').select('id, full_name, avatar_url, username').neq('id', profile?.id ?? '').then(({ data }) => setAllUsers(data ?? [])); }} className="btn-ghost px-3">
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto scrollbar-thin">
            {loading ? (
              <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 text-gold-400 animate-spin" /></div>
            ) : filteredConvos.length === 0 ? (
              <p className="text-sm text-ink-300 text-center py-8">No conversations yet.</p>
            ) : (
              filteredConvos.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setActiveId(c.id)}
                  className={`w-full p-3 flex items-center gap-3 border-b border-gold-500/5 transition-colors ${activeId === c.id ? 'bg-gold-500/10' : 'hover:bg-ink-700/40'}`}
                >
                  <Avatar name={c.name || 'Group'} id={c.id} size="md" />
                  <div className="text-left min-w-0">
                    <p className="font-medium text-gold-200 text-sm truncate">{c.name || 'Direct Message'}</p>
                    <p className="text-xs text-ink-400">{c.is_group ? 'Group chat' : 'Direct message'}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Chat area */}
        <div className="lg:col-span-2 flex flex-col">
          {activeId ? (
            <>
              <div className="p-3 border-b border-gold-500/10 flex items-center justify-between">
                <p className="font-medium text-gold-200">
                  {conversations.find((c) => c.id === activeId)?.name || 'Direct Message'}
                </p>
                <div className="flex gap-2">
                  <button className="btn-ghost px-3 py-2"><Phone className="w-4 h-4" /></button>
                  <button className="btn-ghost px-3 py-2"><Video className="w-4 h-4" /></button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-3">
                {messages.length === 0 ? (
                  <p className="text-sm text-ink-300 text-center py-8">No messages yet. Say hello!</p>
                ) : (
                  messages.map((msg) => {
                    const mine = msg.sender_id === profile?.id;
                    return (
                      <div key={msg.id} className={`flex gap-2 ${mine ? 'justify-end' : ''}`}>
                        {!mine && <Avatar name={msg.sender?.full_name ?? '?'} id={msg.sender_id} size="sm" avatarUrl={msg.sender?.avatar_url || null} />}
                        <div className={`max-w-[70%] rounded-2xl px-4 py-2 ${mine ? 'bg-gradient-to-br from-gold-300 to-gold-500 text-ink-900' : 'bg-ink-700 text-ink-100'}`}>
                          {!mine && <p className="text-xs font-medium opacity-70 mb-0.5">{msg.sender?.full_name}</p>}
                          <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                          <p className={`text-[10px] mt-1 ${mine ? 'text-ink-700' : 'text-ink-400'}`}>{formatTime(msg.created_at)}</p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>
              <div className="p-3 border-t border-gold-500/10 flex gap-2">
                <input
                  className="input-field"
                  placeholder="Type a message..."
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                />
                <button onClick={sendMessage} disabled={!text.trim()} className="btn-gold px-4 disabled:opacity-50">
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-ink-300">Select a conversation</p>
            </div>
          )}
        </div>
      </div>

      {/* New conversation modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={() => setShowNew(false)}>
          <div className="card p-5 w-full max-w-md max-h-[70vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-serif font-bold text-gold-300 mb-3">Start a conversation</h2>
            <div className="space-y-2">
              {allUsers.map((u) => (
                <button key={u.id} onClick={() => startConversation(u.id)} className="flex items-center gap-3 w-full p-2 rounded-lg hover:bg-ink-700/40">
                  <Avatar name={u.full_name} id={u.id} size="sm" avatarUrl={u.avatar_url || null} />
                  <div className="text-left">
                    <p className="text-sm font-medium text-gold-200">{u.full_name}</p>
                    <p className="text-xs text-ink-400">@{u.username}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
