import { useEffect, useState } from 'react';
import { Home, Image as ImageIcon, Heart, Loader2, MessageSquare, Newspaper, PlusSquare, Search, Send, UserCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { formatTime } from '../lib/utils';
import Avatar from '../components/Avatar';
import type { PageId } from '../components/Layout';

type Post = {
  id: string;
  content: string | null;
  image_url: string | null;
  created_at: string;
  author_id: string;
  author: { full_name: string; avatar_url: string | null; username: string | null } | null;
  like_count: number;
  liked_by_me: boolean;
  media_type: 'image' | 'video';
};

export default function Posts({ onNavigate }: { onNavigate: (page: PageId) => void }) {
  const { profile } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [posting, setPosting] = useState(false);

  const loadPosts = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('posts')
      .select(`
        id, content, image_url, media_type, created_at, author_id,
        author:profiles!posts_author_id_fkey(full_name, avatar_url, username),
        like_count:post_likes(count),
        liked_by_me:post_likes(user_id)
      `)
      .order('created_at', { ascending: false })
      .limit(50);
    if (data) {
      const mapped = await Promise.all((data as any[]).map(async (p) => {
        let mediaUrl = p.image_url as string | null;
        if (mediaUrl && !mediaUrl.startsWith('http')) {
          const { data: signed } = await supabase.storage.from('posts').createSignedUrl(mediaUrl, 3600);
          mediaUrl = signed?.signedUrl ?? null;
        }
        return {
          ...p,
          image_url: mediaUrl,
          media_type: p.media_type === 'video' ? 'video' : 'image',
          like_count: p.like_count?.[0]?.count ?? 0,
          liked_by_me: (p.liked_by_me ?? []).some((l: any) => l.user_id === profile?.id),
        };
      }));
      setPosts(mapped as Post[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadPosts();
  }, []);

  const handlePost = async () => {
    if (!content.trim() || !profile) return;
    setPosting(true);
    await supabase.from('posts').insert({
      author_id: profile.id,
      content: content.trim(),
      image_url: imageUrl.trim() || null,
    });
    setContent('');
    setImageUrl('');
    setPosting(false);
    loadPosts();
  };

  const toggleLike = async (post: Post) => {
    if (!profile) return;
    if (post.liked_by_me) {
      await supabase.from('post_likes').delete().eq('post_id', post.id).eq('user_id', profile.id);
    } else {
      await supabase.from('post_likes').insert({ post_id: post.id, user_id: profile.id });
    }
    loadPosts();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Newspaper className="w-7 h-7 text-gold-400" />
        <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">Posts</h1>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-1">
        {[{ name: 'Your story', id: profile?.id ?? 'you', avatarUrl: profile?.avatar_url || null, own: true }, { name: 'Discover', id: 'discover', avatarUrl: null }, { name: 'Creative', id: 'creative', avatarUrl: null }, { name: 'Live now', id: 'live', avatarUrl: null }, { name: 'Community', id: 'community', avatarUrl: null }].map((story) => (
          <button key={story.id} type="button" onClick={() => story.own ? onNavigate('camera') : onNavigate('users')} className="w-16 shrink-0 text-center">
            <span className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full p-0.5 ${story.own ? 'border border-ink-500' : 'bg-gradient-to-br from-gold-300 via-gold-500 to-red-500'}`}>
              <span className="flex h-full w-full items-center justify-center rounded-full bg-ink-800 p-0.5">
                <Avatar name={story.name} id={story.id} size="md" avatarUrl={story.avatarUrl} />
              </span>
            </span>
            <span className="mt-1 block truncate text-[11px] text-ink-300">{story.name}</span>
          </button>
        ))}
      </div>

      {/* Composer */}
      <div className="card p-5">
        <div className="flex gap-3">
          {profile && (
            <Avatar name={profile.full_name} id={profile.id} size="md" avatarUrl={profile.avatar_url || null} />
          )}
          <div className="flex-1 space-y-3">
            <textarea
              className="input-field resize-none"
              rows={3}
              placeholder="Share something with the community..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <ImageIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-500" />
                <input
                  className="input-field pl-10"
                  placeholder="Image URL (optional)"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                />
              </div>
              <button onClick={handlePost} disabled={!content.trim() || posting} className="btn-gold flex items-center gap-2 disabled:opacity-50">
                {posting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Post
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Feed */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 text-gold-400 animate-spin" />
        </div>
      ) : posts.length === 0 ? (
        <div className="card p-12 text-center">
          <Newspaper className="w-12 h-12 text-gold-500/30 mx-auto mb-3" />
          <p className="text-ink-300">No posts yet. Be the first to share!</p>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <div key={post.id} className="card p-5">
              <div className="flex items-start gap-3">
                <Avatar
                  name={post.author?.full_name ?? 'Unknown'}
                  id={post.author?.username ?? post.author_id}
                  size="md"
                  avatarUrl={post.author?.avatar_url || null}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-gold-200">{post.author?.full_name}</p>
                    {post.author?.username && <p className="text-xs text-ink-400">@{post.author.username}</p>}
                    <span className="text-xs text-ink-500">· {formatTime(post.created_at)}</span>
                  </div>
                  {post.content && <p className="text-ink-100 mt-1 whitespace-pre-wrap">{post.content}</p>}
                  {post.image_url && post.media_type === 'video' && (
                    <video src={post.image_url} controls playsInline className="mt-3 max-h-96 w-full rounded-xl bg-black object-contain" />
                  )}
                  {post.image_url && post.media_type !== 'video' && (
                    <img src={post.image_url} alt="" className="mt-3 max-h-96 w-full rounded-xl object-cover" />
                  )}
                  <div className="flex items-center gap-4 mt-3">
                    <button
                      onClick={() => toggleLike(post)}
                      className={`flex items-center gap-1.5 text-sm transition-colors ${post.liked_by_me ? 'text-red-400' : 'text-ink-300 hover:text-red-400'}`}
                    >
                      <Heart className={`w-4 h-4 ${post.liked_by_me ? 'fill-current' : ''}`} />
                      {post.like_count}
                    </button>
                    <button className="flex items-center gap-1.5 text-sm text-ink-300 hover:text-gold-300">
                      <MessageSquare className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-md items-center justify-around border-t border-gold-500/10 bg-ink-900/95 px-4 py-3 backdrop-blur lg:hidden">
        <button type="button" onClick={() => onNavigate('posts')} className="text-gold-400"><Home className="h-5 w-5" /></button>
        <button type="button" onClick={() => onNavigate('users')} className="text-ink-400 hover:text-gold-300"><Search className="h-5 w-5" /></button>
        <button type="button" onClick={() => onNavigate('camera')} className="text-ink-400 hover:text-gold-300"><PlusSquare className="h-5 w-5" /></button>
        <button type="button" onClick={() => onNavigate('messaging')} className="text-ink-400 hover:text-gold-300"><MessageSquare className="h-5 w-5" /></button>
        <button type="button" onClick={() => onNavigate('settings')} className="text-ink-400 hover:text-gold-300"><UserCircle className="h-5 w-5" /></button>
      </nav>
    </div>
  );
}
