import { useEffect, useState } from 'react';
import { BarChart3, TrendingUp, Newspaper, MessageSquare, Users, Trophy, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';

export default function Analytics() {
  const { profile } = useAuth();
  const [stats, setStats] = useState<any>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    (async () => {
      const [p, m, t, s] = await Promise.all([
        supabase.from('posts').select('*', { count: 'exact', head: true }).eq('author_id', profile.id),
        supabase.from('messages').select('*', { count: 'exact', head: true }).eq('sender_id', profile.id),
        supabase.from('tips').select('amount').eq('receiver_id', profile.id),
        supabase.from('user_streaks').select('*').eq('user_id', profile.id).single(),
      ]);
      const myPosts = await supabase.from('posts').select('id').eq('author_id', profile.id);
      const postIds = (myPosts.data ?? []).map((pp: any) => pp.id);
      const l = postIds.length > 0
        ? await supabase.from('post_likes').select('*', { count: 'exact', head: true }).in('post_id', postIds)
        : { count: 0 };
      const tipAmount = (t.data ?? []).reduce((sum: number, r: any) => sum + (r.amount || 0), 0);
      setStats({
        posts: p.count ?? 0,
        messages: m.count ?? 0,
        likesReceived: l.count ?? 0,
        tipsReceived: tipAmount,
        streak: (s.data as any)?.current_streak ?? 0,
        longestStreak: (s.data as any)?.longest_streak ?? 0,
      });
      setLoading(false);
    })();
  }, [profile]);

  const cards = [
    { label: 'Posts', value: stats.posts, icon: Newspaper, color: 'text-gold-400' },
    { label: 'Messages', value: stats.messages, icon: MessageSquare, color: 'text-blue-400' },
    { label: 'Likes Received', value: stats.likesReceived, icon: TrendingUp, color: 'text-red-400' },
    { label: 'Tips Received', value: stats.tipsReceived, icon: Trophy, color: 'text-emerald-400' },
    { label: 'Current Streak', value: `${stats.streak} days`, icon: TrendingUp, color: 'text-gold-300' },
    { label: 'Longest Streak', value: `${stats.longestStreak} days`, icon: Trophy, color: 'text-gold-300' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <BarChart3 className="w-7 h-7 text-gold-400" />
        <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">Analytics</h1>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 text-gold-400 animate-spin" /></div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className="card p-5">
                <Icon className={`w-6 h-6 ${c.color} mb-3`} />
                <p className="text-2xl font-serif font-bold text-gold-200">{c.value}</p>
                <p className="text-xs text-ink-300 uppercase tracking-wider">{c.label}</p>
              </div>
            );
          })}
        </div>
      )}

      <div className="card p-6">
        <h2 className="text-lg font-serif font-semibold text-gold-300 mb-4">Your Blood Points</h2>
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-gold-300 to-gold-500 flex items-center justify-center">
            <Trophy className="w-8 h-8 text-ink-900" />
          </div>
          <div>
            <p className="text-3xl font-serif font-bold text-gold-200">{profile?.blood_points ?? 0}</p>
            <p className="text-sm text-ink-300">Total points earned</p>
          </div>
        </div>
      </div>
    </div>
  );
}
