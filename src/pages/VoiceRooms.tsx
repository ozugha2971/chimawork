import { useEffect, useState } from 'react';
import { Radio, Plus, Loader2, X, Mic, Users, Headphones, Filter } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { formatTime } from '../lib/utils';
import Avatar from '../components/Avatar';

const FILTERS = [
  { id: 'none', label: 'None', color: 'from-ink-700 to-ink-800' },
  { id: 'gold-tint', label: 'Gold Tint', color: 'from-gold-300 to-gold-500' },
  { id: 'vintage', label: 'Vintage', color: 'from-amber-600 to-amber-800' },
  { id: 'noir', label: 'Noir', color: 'from-gray-700 to-gray-900' },
  { id: 'ember', label: 'Ember', color: 'from-red-600 to-orange-700' },
];

export default function VoiceRooms() {
  const { profile } = useAuth();
  const [rooms, setRooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', topic: '', filter_theme: 'none' });

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('voice_rooms')
      .select('id, name, description, host_id, is_live, topic, filter_theme, created_at, host:profiles!voice_rooms_host_id_fkey(full_name, avatar_url), participant_count:voice_room_participants(count)')
      .order('created_at', { ascending: false });
    if (data) setRooms(data.map((r: any) => ({ ...r, participant_count: r.participant_count?.[0]?.count ?? 0 })));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!form.name.trim() || !profile) return;
    const { data } = await supabase.from('voice_rooms').insert({
      name: form.name.trim(),
      description: form.description.trim() || null,
      topic: form.topic.trim() || null,
      filter_theme: form.filter_theme,
      host_id: profile.id,
      is_live: true,
    }).select().single();
    if (data) {
      await supabase.from('voice_room_participants').insert({ room_id: data.id, user_id: profile.id, role: 'speaker' });
      setForm({ name: '', description: '', topic: '', filter_theme: 'none' });
      setShowNew(false);
      load();
    }
  };

  const join = async (roomId: string) => {
    if (!profile) return;
    await supabase.from('voice_room_participants').upsert({ room_id: roomId, user_id: profile.id, role: 'listener' });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Radio className="w-7 h-7 text-gold-400" />
          <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">Voice Rooms</h1>
        </div>
        <button onClick={() => setShowNew(true)} className="btn-gold flex items-center gap-2">
          <Plus className="w-4 h-4" /> Create Room
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 text-gold-400 animate-spin" /></div>
      ) : rooms.length === 0 ? (
        <div className="card p-12 text-center">
          <Radio className="w-12 h-12 text-gold-500/30 mx-auto mb-3" />
          <p className="text-ink-300">No voice rooms yet. Create one and start talking!</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {rooms.map((r) => (
            <div key={r.id} className="card card-hover p-5">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  {r.is_live ? <span className="chip chip-emerald"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> LIVE</span> : <span className="chip chip-red">OFFLINE</span>}
                </div>
                {r.filter_theme && r.filter_theme !== 'none' && (
                  <span className={`chip bg-gradient-to-r ${FILTERS.find((f) => f.id === r.filter_theme)?.color ?? ''} text-ink-900`}>
                    <Filter className="w-3 h-3" /> {FILTERS.find((f) => f.id === r.filter_theme)?.label}
                  </span>
                )}
              </div>
              <h3 className="font-serif font-semibold text-gold-200 text-lg">{r.name}</h3>
              {r.topic && <p className="text-xs text-gold-400 mt-1">{r.topic}</p>}
              {r.description && <p className="text-sm text-ink-300 mt-1 line-clamp-2">{r.description}</p>}
              <div className="flex items-center gap-3 mt-3">
                {r.host && <Avatar name={r.host.full_name} id={r.host_id} size="sm" avatarUrl={r.host.avatar_url || null} />}
                <p className="text-xs text-ink-300">Hosted by {r.host?.full_name}</p>
              </div>
              <div className="flex items-center justify-between mt-4">
                <span className="flex items-center gap-1.5 text-xs text-ink-300">
                  <Users className="w-3.5 h-3.5 text-gold-400" /> {r.participant_count}
                </span>
                <button onClick={() => join(r.id)} className="btn-gold flex items-center gap-1.5 py-2 text-sm">
                  <Headphones className="w-4 h-4" /> Join
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={() => setShowNew(false)}>
          <div className="card p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-serif font-bold text-gold-300">New Voice Room</h2>
              <button onClick={() => setShowNew(false)} className="p-1 rounded-lg hover:bg-ink-700"><X className="w-5 h-5 text-ink-300" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label">Room Name</label>
                <input className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Late Night Vibes" />
              </div>
              <div>
                <label className="label">Topic</label>
                <input className="input-field" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} placeholder="Music, Tech, Gaming..." />
              </div>
              <div>
                <label className="label">Description</label>
                <textarea className="input-field resize-none" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div>
                <label className="label">Filter Theme</label>
                <div className="flex gap-2 flex-wrap">
                  {FILTERS.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setForm({ ...form, filter_theme: f.id })}
                      className={`px-3 py-2 rounded-xl text-xs font-medium transition-all ${form.filter_theme === f.id ? `bg-gradient-to-r ${f.color} text-ink-900` : 'bg-ink-700 text-ink-300'}`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
              <button onClick={create} disabled={!form.name.trim()} className="btn-gold w-full flex items-center justify-center gap-2 disabled:opacity-50">
                <Mic className="w-4 h-4" /> Go Live
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
