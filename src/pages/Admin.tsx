import { useEffect, useState } from 'react';
import { Shield, Users, Newspaper, Loader2, Crown, Ban } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function Admin() {
  const [users, setUsers] = useState<any[]>([]);
  const [stats, setStats] = useState({ posts: 0, users: 0, groups: 0 });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [u, p, g] = await Promise.all([
      supabase.from('profiles').select('id, full_name, email, role, blood_points, created_at').order('created_at', { ascending: false }),
      supabase.from('posts').select('*', { count: 'exact', head: true }),
      supabase.from('groups').select('*', { count: 'exact', head: true }),
    ]);
    if (u.data) setUsers(u.data);
    setStats({ users: u.data?.length ?? 0, posts: p.count ?? 0, groups: g.count ?? 0 });
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const makeAdmin = async (id: string) => {
    await supabase.from('profiles').update({ role: 'admin' }).eq('id', id);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Shield className="w-7 h-7 text-gold-400" />
        <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">Admin Panel</h1>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Users', value: stats.users, icon: Users },
          { label: 'Total Posts', value: stats.posts, icon: Newspaper },
          { label: 'Total Groups', value: stats.groups, icon: Shield },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="card p-5">
              <Icon className="w-6 h-6 text-gold-400 mb-3" />
              <p className="text-2xl font-serif font-bold text-gold-200">{s.value}</p>
              <p className="text-xs text-ink-300 uppercase tracking-wider">{s.label}</p>
            </div>
          );
        })}
      </div>

      <div className="card overflow-hidden">
        <div className="p-4 border-b border-gold-500/10">
          <h2 className="font-serif font-semibold text-gold-200">User Management</h2>
        </div>
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 text-gold-400 animate-spin" /></div>
        ) : (
          <div className="divide-y divide-gold-500/5">
            {users.map((u) => (
              <div key={u.id} className="flex items-center gap-4 p-4">
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gold-200 truncate">{u.full_name} {u.role === 'admin' && <Crown className="inline w-3.5 h-3.5 text-gold-400 ml-1" />}</p>
                  <p className="text-xs text-ink-400 truncate">{u.email}</p>
                </div>
                <span className="text-xs text-gold-400">{u.blood_points} pts</span>
                {u.role !== 'admin' && (
                  <button onClick={() => makeAdmin(u.id)} className="btn-ghost py-1.5 px-3 text-xs flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5" /> Make Admin
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
