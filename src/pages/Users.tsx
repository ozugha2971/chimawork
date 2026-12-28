import { useEffect, useState } from 'react';
import { Users as UsersIcon, Search, Loader2, MessageSquare } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { usePresence } from '../lib/usePresence';
import Avatar from '../components/Avatar';

export default function Users() {
  const { onlineUsers } = usePresence();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, bio, blood_points, created_at')
 .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setUsers(data);
        setLoading(false);
      });
  }, []);

  const filtered = users.filter((u) =>
    !search ||
    u.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    u.username?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <UsersIcon className="w-7 h-7 text-gold-400" />
        <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">Members</h1>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-500" />
        <input
          className="input-field pl-10"
          placeholder="Search members..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 text-gold-400 animate-spin" /></div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((u) => (
            <div key={u.id} className="card card-hover p-5">
              <div className="flex items-start gap-3">
                <Avatar name={u.full_name} id={u.id} size="lg" showStatus isOnline={!!onlineUsers[u.id]} avatarUrl={u.avatar_url || null} />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gold-200 truncate">{u.full_name}</p>
                  {u.username && <p className="text-xs text-ink-400 truncate">@{u.username}</p>}
                  <p className="text-xs text-gold-500 mt-1">{u.blood_points ?? 0} Blood Points</p>
                </div>
              </div>
              {u.bio && <p className="text-sm text-ink-300 mt-3 line-clamp-2">{u.bio}</p>}
              <button className="btn-ghost w-full mt-3 flex items-center justify-center gap-2">
                <MessageSquare className="w-4 h-4" />
                Message
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
