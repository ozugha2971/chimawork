import { useEffect, useState } from 'react';
import {
  Newspaper, Users, UsersRound, MessageSquare, TrendingUp, Heart,
  ArrowUpRight, Sparkles, CalendarDays, Trophy, Radio, Coins, Headphones, Wand2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { usePresence } from '../lib/usePresence';
import { formatTime } from '../lib/utils';
import Avatar from '../components/Avatar';
import type { PageId } from '../components/Layout';

export default function Dashboard({ onNavigate }: { onNavigate: (page: PageId) => void }) {
  const { profile } = useAuth();
  const { onlineUsers } = usePresence();
  const [stats, setStats] = useState({ posts: 0, users: 0, groups: 0, messages: 0 });
  const [recentPosts, setRecentPosts] = useState<any[]>([]);
  const [onlineProfiles, setOnlineProfiles] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([
      supabase.from('posts').select('*', { count: 'exact', head: true }),
      supabase.from('profiles').select('*', { count: 'exact', head: true }),
      supabase.from('groups').select('*', { count: 'exact', head: true }),
      supabase.from('messages').select('*', { count: 'exact', head: true }),
    ]).then(([p, u, g, m]) => {
      setStats({
        posts: p.count ?? 0,
        users: u.count ?? 0,
        groups: g.count ?? 0,
        messages: m.count ?? 0,
      });
    });

    supabase
      .from('posts')
      .select('id, content, image_url, created_at, author:profiles!posts_author_id_fkey(full_name, avatar_url, username)')
      .order('created_at', { ascending: false })
      .limit(5)
      .then(({ data }) => {
        if (data) setRecentPosts(data as any[]);
      });

    supabase
      .from('profiles')
      .select('id, full_name, avatar_url, username')
      .limit(20)
      .then(({ data }) => {
        if (data) setOnlineProfiles(data.filter((p) => onlineUsers[p.id]));
      });
  }, [onlineUsers]);

  const quickActions: { label: string; icon: typeof Newspaper; page: PageId; desc: string }[] = [
    { label: 'Create Post', icon: Newspaper, page: 'posts', desc: 'Share something with the community' },
    { label: 'Take Photo', icon: Sparkles, page: 'camera', desc: 'Capture and share a moment' },
    { label: 'Messages', icon: MessageSquare, page: 'messaging', desc: 'Check your conversations' },
    { label: 'Voice Rooms', icon: Radio, page: 'voicerooms', desc: 'Drop in and talk live' },
    { label: 'Creator Economy', icon: Coins, page: 'creator', desc: 'Tip creators and mint badges' },
    { label: 'Integrations', icon: Headphones, page: 'integrations', desc: 'Connect Spotify, YouTube, Twitch' },
    { label: 'AI Studio', icon: Wand2, page: 'aistudio', desc: 'Smart captions, translate, AI avatars' },
    { label: 'Leaderboard', icon: Trophy, page: 'leaderboard', desc: 'See where you rank' },
  ];

  const statCards = [
    { label: 'Posts', value: stats.posts, icon: Newspaper, color: 'text-gold-400' },
    { label: 'Members', value: stats.users, icon: Users, color: 'text-emerald-400' },
    { label: 'Groups', value: stats.groups, icon: UsersRound, color: 'text-blue-400' },
    { label: 'Messages', value: stats.messages, icon: MessageSquare, color: 'text-pink-400' },
  ];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="card p-6 lg:p-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-gold-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative">
          <p className="text-gold-500/60 text-sm tracking-wider uppercase mb-1">Welcome back</p>
          <h1 className="text-3xl lg:text-4xl font-serif font-bold text-gold-300 embossed-text">
            {profile?.full_name?.split(' ')[0] ?? 'Member'}
          </h1>
          <p className="text-ink-300 mt-2 max-w-xl">
            You have <span className="text-gold-300 font-semibold">{profile?.blood_points ?? 0} Blood Points</span>.
            Keep engaging to unlock new themes and badges.
          </p>
          <button onClick={() => onNavigate('posts')} className="btn-gold mt-4">
            Share something
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="card card-hover p-5">
              <div className="flex items-center justify-between mb-2">
                <Icon className={`w-6 h-6 ${s.color}`} />
                <TrendingUp className="w-4 h-4 text-ink-500" />
              </div>
              <p className="text-2xl font-serif font-bold text-gold-200">{s.value}</p>
              <p className="text-xs text-ink-300 uppercase tracking-wider">{s.label}</p>
            </div>
          );
        })}
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="text-lg font-serif font-semibold text-gold-300 mb-3">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                onClick={() => onNavigate(action.page)}
                className="card card-hover p-5 text-left group"
              >
                <Icon className="w-6 h-6 text-gold-400 mb-3 group-hover:scale-110 transition-transform" />
                <p className="font-medium text-gold-200 text-sm mb-1">{action.label}</p>
                <p className="text-xs text-ink-300 line-clamp-2">{action.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Recent posts */}
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-serif font-semibold text-gold-300">Recent Activity</h2>
            <button onClick={() => onNavigate('posts')} className="text-xs text-gold-400 hover:text-gold-300 flex items-center gap-1">
              View all <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          <div className="space-y-3">
            {recentPosts.length === 0 ? (
              <div className="card p-8 text-center">
                <Newspaper className="w-10 h-10 text-gold-500/30 mx-auto mb-2" />
                <p className="text-ink-300">No posts yet. Be the first to share!</p>
              </div>
            ) : (
              recentPosts.map((post) => (
                <div key={post.id} className="card p-4">
                  <div className="flex items-start gap-3">
                    <Avatar
                      name={post.author?.full_name ?? 'Unknown'}
                      id={post.author?.username ?? post.id}
                      size="sm"
                      avatarUrl={post.author?.avatar_url || null}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-gold-200 text-sm">{post.author?.full_name}</p>
                        <span className="text-xs text-ink-500">{formatTime(post.created_at)}</span>
                      </div>
                      <p className="text-sm text-ink-200 mt-1">{post.content}</p>
                      {post.image_url && (
                        <img src={post.image_url} alt="" className="mt-3 rounded-xl max-h-64 object-cover" />
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Online now */}
        <div>
          <h2 className="text-lg font-serif font-semibold text-gold-300 mb-3">Online Now</h2>
          <div className="card p-4 space-y-3">
            {onlineProfiles.length === 0 ? (
              <p className="text-sm text-ink-300 text-center py-4">No one online right now.</p>
            ) : (
              onlineProfiles.map((p) => (
                <button
                  key={p.id}
                  onClick={() => onNavigate('messaging')}
                  className="flex items-center gap-3 w-full hover:bg-ink-700/40 p-2 rounded-lg transition-colors"
                >
                  <Avatar name={p.full_name} id={p.id} size="sm" showStatus isOnline avatarUrl={p.avatar_url || null} />
                  <div className="text-left">
                    <p className="text-sm font-medium text-gold-200">{p.full_name}</p>
                    <p className="text-xs text-ink-300">@{p.username}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
