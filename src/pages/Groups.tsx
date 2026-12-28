import { useEffect, useState } from 'react';
import { UsersRound, Plus, Loader2, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { formatTime } from '../lib/utils';

export default function Groups() {
  const { profile } = useAuth();
  const [groups, setGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const loadGroups = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('groups')
      .select('id, name, description, created_at, member_count:group_members(count)')
      .order('created_at', { ascending: false });
    if (data) setGroups(data.map((g: any) => ({ ...g, member_count: g.member_count?.[0]?.count ?? 0 })));
    setLoading(false);
  };

  useEffect(() => { loadGroups(); }, []);

  const createGroup = async () => {
    if (!name.trim() || !profile) return;
    const { data } = await supabase.from('groups').insert({
      name: name.trim(),
      description: description.trim() || null,
      creator_id: profile.id,
    }).select().single();
    if (data) {
      await supabase.from('group_members').insert({ group_id: data.id, user_id: profile.id });
      setName('');
      setDescription('');
      setShowNew(false);
      loadGroups();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <UsersRound className="w-7 h-7 text-gold-400" />
          <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">Groups</h1>
        </div>
        <button onClick={() => setShowNew(true)} className="btn-gold flex items-center gap-2">
          <Plus className="w-4 h-4" /> New Group
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 text-gold-400 animate-spin" /></div>
      ) : groups.length === 0 ? (
        <div className="card p-12 text-center">
          <UsersRound className="w-12 h-12 text-gold-500/30 mx-auto mb-3" />
          <p className="text-ink-300">No groups yet. Create one!</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {groups.map((g) => (
            <div key={g.id} className="card card-hover p-5">
              <h3 className="font-serif font-semibold text-gold-200 text-lg">{g.name}</h3>
              {g.description && <p className="text-sm text-ink-300 mt-1 line-clamp-2">{g.description}</p>}
              <div className="flex items-center justify-between mt-4">
                <span className="chip chip-gold">{g.member_count} members</span>
                <span className="text-xs text-ink-400">{formatTime(g.created_at)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={() => setShowNew(false)}>
          <div className="card p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-serif font-bold text-gold-300">New Group</h2>
              <button onClick={() => setShowNew(false)} className="p-1 rounded-lg hover:bg-ink-700"><X className="w-5 h-5 text-ink-300" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label">Group Name</label>
                <input className="input-field" value={name} onChange={(e) => setName(e.target.value)} placeholder="My Awesome Group" />
              </div>
              <div>
                <label className="label">Description</label>
                <textarea className="input-field resize-none" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What's this group about?" />
              </div>
              <button onClick={createGroup} disabled={!name.trim()} className="btn-gold w-full disabled:opacity-50">Create Group</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
