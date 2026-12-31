import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown, ArrowUp, Check, Flame, Heart, Loader2, MessageCircle,
  Pause, Play, Send, Share2, Volume2, VolumeX, X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import Avatar from '../components/Avatar';

type FeedTab = 'for-you' | 'following';
type FeedSource = 'demo' | 'database';

type BloodyVideo = {
  id: string;
  authorId: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  location: string;
  caption: string;
  videoUrl: string;
  mediaType: 'video' | 'image';
  likeCount: number;
  commentCount: number;
  source: FeedSource;
};

type Comment = {
  id: string;
  content: string;
  created_at: string;
  author: { full_name: string; avatar_url: string | null } | null;
};

type BloodyProps = {
  onCreate: () => void;
};

const DEMO_VIDEOS: BloodyVideo[] = [
  {
    id: 'demo-lagos',
    authorId: 'demo-lagos',
    name: 'Amara Cole',
    username: 'amaracole',
    avatarUrl: null,
    location: 'Lagos, NG',
    caption: 'Golden hour on the coast. Keep moving with the light. #Lagos #GoldenHour',
    videoUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
    mediaType: 'video',
    likeCount: 24800,
    commentCount: 382,
    source: 'demo',
  },
  {
    id: 'demo-london',
    authorId: 'demo-london',
    name: 'Maya Stone',
    username: 'mayastone',
    avatarUrl: null,
    location: 'London, UK',
    caption: 'Rain, reflections, and a city that never really sleeps. #London #CityPulse',
    videoUrl: 'https://media.w3.org/2010/05/sintel/trailer.mp4',
    mediaType: 'video',
    likeCount: 17600,
    commentCount: 219,
    source: 'demo',
  },
  {
    id: 'demo-tokyo',
    authorId: 'demo-tokyo',
    name: 'Ren Ito',
    username: 'reninmotion',
    avatarUrl: null,
    location: 'Tokyo, JP',
    caption: 'A quiet frame in a loud city. #Tokyo #NightWalk',
    videoUrl: 'https://media.w3.org/2010/05/bunny/trailer.mp4',
    mediaType: 'video',
    likeCount: 31400,
    commentCount: 501,
    source: 'demo',
  },
  {
    id: 'demo-nyc',
    authorId: 'demo-nyc',
    name: 'Jules Carter',
    username: 'julesafterdark',
    avatarUrl: null,
    location: 'New York, US',
    caption: 'Find your rhythm and let the rest catch up. #NYC #StreetStyle',
    videoUrl: 'https://media.w3.org/2010/05/video/movie_300.mp4',
    mediaType: 'video',
    likeCount: 12700,
    commentCount: 148,
    source: 'demo',
  },
  {
    id: 'demo-cape-town',
    authorId: 'demo-cape-town',
    name: 'Lebo Mokoena',
    username: 'lebomakes',
    avatarUrl: null,
    location: 'Cape Town, ZA',
    caption: 'Fresh air, open roads, new ideas. #CapeTown #Outside',
    videoUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.webm',
    mediaType: 'video',
    likeCount: 9200,
    commentCount: 96,
    source: 'demo',
  },
  {
    id: 'demo-sao-paulo',
    authorId: 'demo-sao-paulo',
    name: 'Nina Rocha',
    username: 'ninarocha',
    avatarUrl: null,
    location: 'São Paulo, BR',
    caption: 'Colour is a state of mind. #SaoPaulo #CreateMore',
    videoUrl: 'https://media.w3.org/2010/05/sintel/trailer.mp4',
    mediaType: 'video',
    likeCount: 20400,
    commentCount: 306,
    source: 'demo',
  },
];

export default function Bloody({ onCreate }: BloodyProps) {
  const { profile } = useAuth();
  const [tab, setTab] = useState<FeedTab>('for-you');
  const [videos, setVideos] = useState<BloodyVideo[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [followedIds, setFollowedIds] = useState<Set<string>>(new Set());
  const [commentPost, setCommentPost] = useState<BloodyVideo | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const feedRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  const loadFeed = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from('posts')
      .select(`
        id, author_id, content, image_url, media_type, destination, location,
        like_count:post_likes(count),
        comment_count:post_comments(count),
        author:profiles!posts_author_id_fkey(full_name, avatar_url, username)
      `)
      .eq('destination', 'bloody')
      .eq('visibility', 'public')
      .in('media_type', ['video', 'image'])
      .order('created_at', { ascending: false })
      .limit(40);

    if (tab === 'following' && profile) {
      const { data: follows } = await supabase
        .from('profile_follows')
        .select('following_id')
        .eq('follower_id', profile.id);
      const ids = (follows ?? []).map((follow) => follow.following_id);
      query = ids.length ? query.in('author_id', ids) : query.in('author_id', ['00000000-0000-0000-0000-000000000000']);
    }

    const { data } = await query;
    const databaseVideos: BloodyVideo[] = [];
    for (const row of (data ?? []) as any[]) {
      if (!row.image_url) continue;
      let videoUrl = row.image_url as string;
      if (!videoUrl.startsWith('http')) {
        const { data: signed } = await supabase.storage.from('posts').createSignedUrl(videoUrl, 3600);
        videoUrl = signed?.signedUrl ?? '';
      }
      if (!videoUrl) continue;
      const author = Array.isArray(row.author) ? row.author[0] : row.author;
      databaseVideos.push({
        id: row.id,
        authorId: row.author_id,
        name: author?.full_name ?? 'Bloodline creator',
        username: author?.username ?? 'creator',
        avatarUrl: author?.avatar_url ?? null,
        location: row.location || 'Global creator',
        caption: row.content ?? '',
        videoUrl,
        mediaType: row.media_type === 'image' ? 'image' : 'video',
        likeCount: row.like_count?.[0]?.count ?? 0,
        commentCount: row.comment_count?.[0]?.count ?? 0,
        source: 'database',
      });
    }

    setVideos(databaseVideos.length ? databaseVideos : DEMO_VIDEOS);
    setActiveIndex(0);
    setLoading(false);
  }, [profile, tab]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      const next = event.key === 'ArrowDown' ? Math.min(activeIndex + 1, videos.length - 1) : Math.max(activeIndex - 1, 0);
      scrollToVideo(next);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, videos.length]);

  useEffect(() => {
    Object.entries(videoRefs.current).forEach(([id, video]) => {
      if (!video) return;
      const isActive = videos[activeIndex]?.id === id;
      video.muted = muted;
      if (isActive && !paused) {
        void video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    });
  }, [activeIndex, muted, paused, videos]);

  const scrollToVideo = (index: number) => {
    const container = feedRef.current;
    if (!container) return;
    container.scrollTo({ top: index * container.clientHeight, behavior: 'smooth' });
    setActiveIndex(index);
    setPaused(false);
  };

  const handleScroll = () => {
    const container = feedRef.current;
    if (!container || !container.clientHeight) return;
    const nextIndex = Math.round(container.scrollTop / container.clientHeight);
    if (nextIndex !== activeIndex) {
      setActiveIndex(nextIndex);
      setPaused(false);
    }
  };

  const toggleLike = async (video: BloodyVideo) => {
    if (!profile || video.source === 'demo') {
      setLikedIds((current) => toggleSet(current, video.id));
      return;
    }
    const isLiked = likedIds.has(video.id);
    if (isLiked) {
      await supabase.from('post_likes').delete().eq('post_id', video.id).eq('user_id', profile.id);
    } else {
      await supabase.from('post_likes').insert({ post_id: video.id, user_id: profile.id });
    }
    setLikedIds((current) => toggleSet(current, video.id));
    setVideos((current) => current.map((item) => item.id === video.id ? { ...item, likeCount: item.likeCount + (isLiked ? -1 : 1) } : item));
  };

  const toggleFollow = async (video: BloodyVideo) => {
    if (!profile || video.source === 'demo' || video.authorId === profile.id) return;
    const isFollowing = followedIds.has(video.authorId);
    if (isFollowing) {
      await supabase.from('profile_follows').delete().eq('follower_id', profile.id).eq('following_id', video.authorId);
    } else {
      await supabase.from('profile_follows').insert({ follower_id: profile.id, following_id: video.authorId });
    }
    setFollowedIds((current) => toggleSet(current, video.authorId));
  };

  const shareVideo = async (video: BloodyVideo) => {
    const shareUrl = `${window.location.origin}/?bloody=${encodeURIComponent(video.id)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `Bloody by @${video.username}`, text: video.caption, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        setNotice('Bloody link copied');
        window.setTimeout(() => setNotice(''), 2200);
      }
    } catch {
      setNotice('Sharing cancelled');
      window.setTimeout(() => setNotice(''), 2200);
    }
  };

  return (
    <div className="relative -m-4 flex min-h-[calc(100vh-4.5rem)] flex-col bg-ink-900 lg:-m-8 lg:min-h-screen">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 py-4 lg:px-8">
        <div className="pointer-events-auto flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-gold-300 to-gold-500 text-ink-900 shadow-gold-sm">
            <Flame className="h-5 w-5" fill="currentColor" />
          </div>
          <div className="hidden sm:block">
            <p className="text-sm font-semibold tracking-[0.18em] text-gold-300">BLOODY</p>
            <p className="text-[10px] uppercase tracking-[0.15em] text-ink-400">Discover the pulse</p>
          </div>
        </div>
        <div className="pointer-events-auto flex items-center gap-3">
          <div className="flex rounded-full border border-gold-500/25 bg-ink-800/90 p-1 backdrop-blur-md">
            {(['for-you', 'following'] as FeedTab[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setTab(option)}
                className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${tab === option ? 'bg-gold-400 text-ink-900' : 'text-ink-300 hover:text-gold-200'}`}
              >
                {option === 'for-you' ? 'For You' : 'Following'}
              </button>
            ))}
          </div>
          <button type="button" onClick={onCreate} className="btn-gold hidden items-center gap-2 px-3 py-2 text-xs sm:flex">
            <span className="text-lg leading-none">+</span> Create Bloody
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-1 items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-gold-400" /></div>
      ) : (
        <div ref={feedRef} onScroll={handleScroll} className="mx-auto h-[calc(100vh-4.5rem)] w-full snap-y snap-mandatory overflow-y-auto overscroll-contain scrollbar-thin lg:h-screen">
          {videos.map((video, index) => (
            <div key={video.id} className="flex h-full snap-start items-center justify-center px-0 py-0 sm:px-4 lg:px-0">
              <article className="relative h-full w-full overflow-hidden bg-ink-800 sm:h-[calc(100%-2rem)] sm:max-w-[28rem] sm:rounded-[2rem] sm:border sm:border-gold-500/15 sm:shadow-2xl lg:h-[min(90vh,52rem)]">
                {video.mediaType === 'video' ? (
                  <video
                    ref={(element) => { videoRefs.current[video.id] = element; }}
                    src={video.videoUrl}
                    className="absolute inset-0 h-full w-full object-cover"
                    autoPlay={index === 0}
                    muted={muted}
                    loop
                    playsInline
                    preload={Math.abs(index - activeIndex) <= 1 ? 'auto' : 'metadata'}
                    onClick={() => { if (index === activeIndex) setPaused((current) => !current); }}
                  />
                ) : (
                  <img src={video.videoUrl} alt="" className="absolute inset-0 h-full w-full object-cover" onClick={() => { if (index === activeIndex) setPaused((current) => !current); }} />
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/85" />
                <div className="absolute inset-x-0 bottom-0 z-10 flex items-end gap-4 p-5 pb-7">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3">
                      <Avatar name={video.name} id={video.authorId} size="md" avatarUrl={video.avatarUrl} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">{video.name}</p>
                        <p className="flex items-center gap-1 text-xs text-white/65">@{video.username} <span>·</span> {video.location}</p>
                      </div>
                      {video.source === 'database' && video.authorId !== profile?.id && (
                        <button type="button" onClick={() => toggleFollow(video)} className="ml-auto rounded-full border border-gold-300/70 px-3 py-1.5 text-xs font-semibold text-gold-200 transition-colors hover:bg-gold-400 hover:text-ink-900">
                          {followedIds.has(video.authorId) ? <Check className="h-3 w-3" /> : 'Follow'}
                        </button>
                      )}
                    </div>
                    <p className="mt-3 text-sm leading-6 text-white">{video.caption}</p>
                    <p className="mt-3 flex items-center gap-2 text-xs text-gold-200"><Volume2 className="h-3.5 w-3.5" /> Original sound · BLOODLINE</p>
                  </div>

                  <div className="flex shrink-0 flex-col items-center gap-4 pb-1">
                    <ActionButton label={formatCount(video.likeCount + (likedIds.has(video.id) ? 1 : 0))} active={likedIds.has(video.id)} onClick={() => toggleLike(video)}>
                      <Heart className="h-6 w-6" fill={likedIds.has(video.id) ? 'currentColor' : 'none'} />
                    </ActionButton>
                    <ActionButton label={formatCount(video.commentCount)} onClick={() => setCommentPost(video)}>
                      <MessageCircle className="h-6 w-6" />
                    </ActionButton>
                    <ActionButton label="Share" onClick={() => shareVideo(video)}>
                      <Share2 className="h-6 w-6" />
                    </ActionButton>
                    <button type="button" onClick={() => setMuted((current) => !current)} className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/35 text-white backdrop-blur-sm transition-colors hover:border-gold-300 hover:text-gold-200" aria-label={muted ? 'Unmute video' : 'Mute video'}>
                      {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                    </button>
                  </div>
                </div>

                {index === activeIndex && (
                  <button type="button" onClick={() => setPaused((current) => !current)} className={`absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/35 p-4 text-white backdrop-blur-sm transition-opacity ${paused ? 'opacity-100' : 'opacity-0 hover:opacity-100'}`} aria-label={paused ? 'Play video' : 'Pause video'}>
                    {paused ? <Play className="h-7 w-7" fill="currentColor" /> : <Pause className="h-7 w-7" />}
                  </button>
                )}
              </article>
            </div>
          ))}
        </div>
      )}

      <div className="pointer-events-none absolute bottom-5 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-3 rounded-full border border-gold-500/15 bg-black/35 px-3 py-2 text-[10px] uppercase tracking-[0.18em] text-white/50 backdrop-blur-md lg:flex">
        <ArrowUp className="h-3 w-3" /> Scroll to explore <ArrowDown className="h-3 w-3" />
      </div>
      <button type="button" onClick={onCreate} className="fixed bottom-20 right-5 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-gold-300 to-gold-500 text-2xl font-semibold text-ink-900 shadow-gold lg:hidden" aria-label="Create Bloody">+</button>
      {notice && <div className="fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-full bg-gold-400 px-4 py-2 text-xs font-semibold text-ink-900 shadow-gold">{notice}</div>}
      {commentPost && <CommentsDrawer post={commentPost} onClose={() => setCommentPost(null)} profileId={profile?.id ?? null} />}
    </div>
  );
}

function ActionButton({ children, label, active, onClick }: { children: React.ReactNode; label: string; active?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`flex flex-col items-center gap-1 text-[11px] font-medium ${active ? 'text-red-400' : 'text-white'} transition-transform hover:scale-105`}>
      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/35 backdrop-blur-sm">{children}</span>
      <span>{label}</span>
    </button>
  );
}

function CommentsDrawer({ post, onClose, profileId }: { post: BloodyVideo; onClose: () => void; profileId: string | null }) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (post.source === 'demo') {
      setComments([]);
      setLoading(false);
      return;
    }
    supabase
      .from('post_comments')
      .select('id, content, created_at, author:profiles!post_comments_author_id_fkey(full_name, avatar_url)')
      .eq('post_id', post.id)
      .order('created_at', { ascending: true })
      .limit(80)
      .then(({ data }) => {
        setComments((data ?? []).map((row: any) => ({ ...row, author: Array.isArray(row.author) ? row.author[0] ?? null : row.author })) as Comment[]);
        setLoading(false);
      });
  }, [post]);

  const submit = async () => {
    if (!text.trim() || !profileId || post.source === 'demo') return;
    setPosting(true);
    setError('');
    const { data, error: commentError } = await supabase
      .from('post_comments')
      .insert({ post_id: post.id, content: text.trim() })
      .select('id, content, created_at, author:profiles!post_comments_author_id_fkey(full_name, avatar_url)')
      .maybeSingle();
    if (commentError || !data) {
      setError('Could not add your comment right now.');
    } else {
      const row: any = data;
      setComments((current) => [...current, { ...row, author: Array.isArray(row.author) ? row.author[0] ?? null : row.author }]);
      setText('');
    }
    setPosting(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-gold-500/15 bg-ink-900 shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-gold-500/10 p-5">
          <div><p className="font-serif text-xl font-semibold text-gold-300">Comments</p><p className="text-xs text-ink-400">Join the conversation</p></div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-ink-300 hover:bg-ink-700 hover:text-white"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">
          {post.source === 'demo' ? <p className="py-8 text-center text-sm text-ink-400">Demo comments will appear once this creator joins BLOODLINE.</p> : loading ? <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-gold-400" /></div> : comments.length === 0 ? <p className="py-8 text-center text-sm text-ink-400">Be the first to say something.</p> : <div className="space-y-5">{comments.map((comment) => <div key={comment.id} className="flex gap-3"><Avatar name={comment.author?.full_name ?? 'Creator'} id={comment.id} size="sm" avatarUrl={comment.author?.avatar_url} /><div><p className="text-xs font-semibold text-gold-200">{comment.author?.full_name ?? 'Creator'}</p><p className="mt-1 text-sm leading-5 text-ink-200">{comment.content}</p></div></div>)}</div>}
        </div>
        <div className="border-t border-gold-500/10 p-4">
          {error && <p className="mb-2 text-xs text-red-400">{error}</p>}
          <div className="flex gap-2"><input className="input-field" placeholder={post.source === 'demo' ? 'Sign in to comment' : 'Add a comment...'} value={text} onChange={(event) => setText(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && submit()} disabled={!profileId || post.source === 'demo'} /><button type="button" onClick={submit} disabled={posting || !text.trim() || !profileId || post.source === 'demo'} className="btn-gold px-4 disabled:opacity-50"><Send className="h-4 w-4" /></button></div>
        </div>
      </aside>
    </div>
  );
}

function toggleSet(current: Set<string>, value: string) {
  const next = new Set(current);
  if (next.has(value)) next.delete(value); else next.add(value);
  return next;
}

function formatCount(value: number) {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}K`;
  return String(value);
}
