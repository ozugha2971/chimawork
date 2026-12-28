import { useEffect, useState } from 'react';
import { Trophy, Crown, Medal, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import Avatar from '../components/Avatar';

export default function Leaderboard() {
  const { profile } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, blood_points')
      .order('blood_points', { ascending: false })
      .limit(20)
      .then(({ data }) => {
        if (data) setUsers(data);
        setLoading(false);
      });
  }, []);

  const myRank = users.findIndex((u) => u.id === profile?.id) + 1;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Trophy className="w-7 h-7 text-gold-400" />
        <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">Leaderboard</h1>
      </div>

      {/* Top 3 podium */}
      {!loading && users.length >= 3 && (
        <div className="grid grid-cols-3 gap-4">
          {[1, 0, 2].map((idx) => {
            const u = users[idx];
            const rank = idx + 1;
            const heights = ['h-32', 'h-40', 'h-28'];
            const colors = ['from-gray-300 to-gray-500', 'from-gold-300 to-gold-500', 'from-amber-600 to-amber-800'];
            const icons = [Medal, Crown, Medal];
            const Icon = icons[idx];
            return (
              <div key={u.id} className="flex flex-col items-center">
                <Avatar name={u.full_name} id={u.id} size={rank === 1 ? 'xl' : 'lg'} avatarUrl={u.avatar_url || null} />
                <p className="font-medium text-gold-200 mt-2 text-sm text-center truncate w-full">{u.full_name}</p>
                <p className="text-xs text-gold-400">{u.blood_points} pts</p>
                <div className={`mt-2 w-full ${heights[idx]} rounded-t-xl bg-gradient-to-b ${colors[idx]} flex items-center justify-center`}>
                  <Icon className="w-8 h-8 text-ink-900" />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 text-gold-400 animate-spin" /></div>
      ) : (
        <div className="card overflow-hidden">
          {users.map((u, i) => {
            const mine = u.id === profile?.id;
            return (
              <div key={u.id} className={`flex items-center gap-4 p-4 border-b border-gold-500/5 last:border-0 ${mine ? 'bg-gold-500/10' : ''}`}>
                <span className={`w-8 text-center font-serif font-bold ${i < 3 ? 'text-gold-300' : 'text-ink-400'}`}>{i + 1}</span>
                <Avatar name={u.full_name} id={u.id} size="md" avatarUrl={u.avatar_url || null} />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gold-200 truncate">{u.full_name} {mine && <span className="text-xs text-gold-400">(You)</span>}</p>
                  {u.username && <p className="text-xs text-ink-400">@{u.username}</p>}
                </div>
                <span className="text-gold-300 font-semibold">{u.blood_points} pts</span>
              </div>
            );
          })}
        </div>
      )}

      {myRank > 0 && (
        <p className="text-center text-sm text-ink-300">You're ranked #{myRank} out of {users.length} members</p>
      )}
    </div>
  );
}
