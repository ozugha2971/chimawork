import { useEffect, useState, useRef } from 'react';
import { Sparkles, Send, Loader2, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';

type Msg = { id: string; role: 'user' | 'assistant'; content: string; created_at: string };

export default function Assistant() {
  const { profile } = useAuth();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profile) return;
    supabase
      .from('ai_chat_history')
      .select('*')
      .eq('user_id', profile.id)
      .order('created_at', { ascending: true })
      .limit(50)
      .then(({ data }) => {
        if (data) setMessages(data as Msg[]);
      });
  }, [profile]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const send = async () => {
    if (!input.trim() || !profile || loading) return;
    const userMsg: Msg = { id: crypto.randomUUID(), role: 'user', content: input.trim(), created_at: new Date().toISOString() };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const { data: session } = await supabase.auth.getSession();
      const token = session.session?.access_token;
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-chat`;
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: userMsg.content, action: 'chat' }),
      });
      const data = await res.json();
      const aiContent = data.response || data.message || 'Sorry, I could not respond right now.';
      const aiMsg: Msg = { id: crypto.randomUUID(), role: 'assistant', content: aiContent, created_at: new Date().toISOString() };
      setMessages((prev) => [...prev, aiMsg]);
      await supabase.from('ai_chat_history').insert([
        { user_id: profile.id, role: 'user', content: userMsg.content },
        { user_id: profile.id, role: 'assistant', content: aiContent },
      ]);
    } catch {
      const errMsg: Msg = { id: crypto.randomUUID(), role: 'assistant', content: 'Connection error. Try again later.', created_at: new Date().toISOString() };
      setMessages((prev) => [...prev, errMsg]);
    }
    setLoading(false);
  };

  const clearHistory = async () => {
    if (!profile) return;
    await supabase.from('ai_chat_history').delete().eq('user_id', profile.id);
    setMessages([]);
  };

  return (
    <div className="space-y-4 h-[calc(100vh-8rem)] flex flex-col">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Sparkles className="w-7 h-7 text-gold-400" />
          <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">AI Assistant</h1>
        </div>
        <button onClick={clearHistory} className="btn-ghost flex items-center gap-2 py-2">
          <Trash2 className="w-4 h-4" /> Clear
        </button>
      </div>

      <div className="card flex-1 overflow-hidden flex flex-col">
        <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4">
          {messages.length === 0 ? (
            <div className="text-center py-12">
              <Sparkles className="w-12 h-12 text-gold-500/30 mx-auto mb-3" />
              <p className="text-ink-300">Ask me anything. I'm here to help.</p>
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : ''}`}>
                <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${m.role === 'user' ? 'bg-gradient-to-br from-gold-300 to-gold-500 text-ink-900' : 'bg-ink-700 text-ink-100'}`}>
                  <p className="text-sm whitespace-pre-wrap">{m.content}</p>
                </div>
              </div>
            ))
          )}
          {loading && (
            <div className="flex justify-center"><Loader2 className="w-5 h-5 text-gold-400 animate-spin" /></div>
          )}
          <div ref={endRef} />
        </div>

        <div className="p-3 border-t border-gold-500/10 flex gap-2">
          <input
            className="input-field"
            placeholder="Ask your AI assistant..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            disabled={loading}
          />
          <button onClick={send} disabled={loading || !input.trim()} className="btn-gold px-4 disabled:opacity-50">
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
