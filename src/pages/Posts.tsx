import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  ChevronLeft, Globe, Heart, ImagePlus, Loader2, MessageCircle,
  PlayCircle, Send, Trash2, Users, Video as VideoIcon, X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { formatTime } from '../lib/utils';
import Avatar from '../components/Avatar';
import type { PageId } from '../components/Layout';

type Visibility = 'friends' | 'public';

type StoryPost = {
  id: string;
  content: string | null;
  image_url: string | null;
  media_path: string | null;
  destination: 'story' | 'bloody';
  created_at: string;
  author_id: string;
  author: { full_name: string; avatar_url: string | null; username: string | null } | null;
  like_count: number;
  liked_by_me: boolean;
  media_type: 'image' | 'video';
  visibility: Visibility;
};

type StoryGroup = {
  authorId: string;
  name: string;
  username: string | null;
  avatarUrl: string | null;
  visibility: Visibility;
  isOwn: boolean;
  posts: StoryPost[];
};

const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const STORY_DURATION_MS = 5000;
const TICK_MS = 50;

export default function Posts({ onNavigate }: { onNavigate: (page: PageId) => void }) {
  const { profile } = useAuth();
  const [stories, setStories] = useState<StoryPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);
  const [audience, setAudience] = useState<Visibility>('friends');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');
  const [viewerStart, setViewerStart] = useState<number | null>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);

  const loadStories = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('posts')
      .select(`
        id, content, image_url, media_type, destination, visibility, expires_at, created_at, author_id,
        author:profiles!posts_author_id_fkey(full_name, avatar_url, username),
        like_count:post_likes(count),
        liked_by_me:post_likes(user_id)
      `)
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .order('created_at', { ascending: false })
      .limit(100);
    if (data) {
      const mapped = await Promise.all((data as any[]).map(async (p) => {
        let mediaUrl = p.image_url as string | null;
        if (mediaUrl && !mediaUrl.startsWith('http')) {
          const { data: signed } = await supabase.storage.from('posts').createSignedUrl(mediaUrl, 3600);
          mediaUrl = signed?.signedUrl ?? null;
        }
        return {
          ...p,
          media_path: p.image_url as string | null,
          image_url: mediaUrl,
          media_type: p.media_type === 'video' ? 'video' : 'image',
          visibility: p.visibility === 'public' ? 'public' : 'friends',
          like_count: p.like_count?.[0]?.count ?? 0,
          liked_by_me: (p.liked_by_me ?? []).some((l: any) => l.user_id === profile?.id),
        } as StoryPost;
      }));
      setStories(mapped);
    }
    setLoading(false);
  }, [profile?.id]);

  useEffect(() => {
    loadStories();
  }, [loadStories]);

  useEffect(() => {
    return () => {
      if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    };
  }, [mediaPreview]);

  const chooseMedia = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) {
      setError('Please choose a photo or a video.');
      return;
    }
    const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (file.size > maxBytes) {
      setError(isVideo ? 'Videos must be 100 MB or smaller.' : 'Photos must be 10 MB or smaller.');
      return;
    }
    setError('');
    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    setMediaFile(file);
    setMediaPreview(URL.createObjectURL(file));
  };

  const clearMedia = () => {
    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    setMediaFile(null);
    setMediaPreview(null);
  };

  const shareStory = async () => {
    if (!profile || (!mediaFile && !content.trim())) return;
    setPosting(true);
    setError('');
    let uploadedPath = '';

    try {
      let mediaType: 'image' | 'video' | null = null;
      if (mediaFile) {
        mediaType = mediaFile.type.startsWith('video/') ? 'video' : 'image';
        const extension = mediaFile.type.split('/')[1]?.split(';')[0] || (mediaType === 'video' ? 'mp4' : 'jpg');
        uploadedPath = `${profile.id}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage.from('posts').upload(uploadedPath, mediaFile, {
          contentType: mediaFile.type,
          upsert: false,
        });
        if (uploadError) throw uploadError;
      }

      const { error: postError } = await supabase.from('posts').insert({
        author_id: profile.id,
        content: content.trim(),
        image_url: uploadedPath || null,
        media_type: mediaType ?? 'image',
        visibility: audience,
      });
      if (postError) {
        if (uploadedPath) await supabase.storage.from('posts').remove([uploadedPath]);
        throw postError;
      }

      setContent('');
      clearMedia();
      await loadStories();
    } catch {
      setError('Could not share your story right now. Please try again.');
    } finally {
      setPosting(false);
    }
  };

  const deleteStory = async (story: StoryPost) => {
    if (!profile || story.author_id !== profile.id) return;
    if (!window.confirm('Remove this Story? This cannot be undone.')) return;
    const { error: deleteError } = await supabase.from('posts').delete().eq('id', story.id).eq('author_id', profile.id);
    if (deleteError) {
      setError('Could not remove your Story right now.');
      return;
    }
    if (story.media_path && !story.media_path.startsWith('http')) {
      await supabase.storage.from('posts').remove([story.media_path]);
    }
    setStories((current) => current.filter((item) => item.id !== story.id));
  };

  const toggleLike = async (post: StoryPost) => {
    if (!profile) return;
    if (post.liked_by_me) {
      await supabase.from('post_likes').delete().eq('post_id', post.id).eq('user_id', profile.id);
    } else {
      await supabase.from('post_likes').insert({ post_id: post.id, user_id: profile.id });
    }
    loadStories();
  };

  const { friendGroups, publicGroups, ownGroup } = buildGroups(stories, profile?.id ?? '');
  const allGroups = [...(ownGroup ? [ownGroup] : []), ...friendGroups, ...publicGroups];

  const openViewer = (group: StoryGroup) => {
    const index = allGroups.findIndex((g) => g.authorId === group.authorId);
    if (index >= 0) setViewerStart(index);
  };

  const circleRing = 'bg-gradient-to-tr from-gold-300 via-gold-500 to-red-500';

  const renderCircle = (group: StoryGroup) => (
    <button key={group.authorId} type="button" onClick={() => openViewer(group)} className="w-16 shrink-0 text-center group">
      <span className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full p-[2px] transition-transform group-hover:scale-105 ${circleRing}`}>
        <span className="flex h-full w-full items-center justify-center rounded-full bg-ink-800 p-0.5">
          <Avatar name={group.name} id={group.authorId} size="md" avatarUrl={group.avatarUrl} />
        </span>
      </span>
      <span className="mt-1 block truncate text-[11px] text-ink-300">{group.isOwn ? 'Your story' : group.name.split(' ')[0]}</span>
    </button>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <PlayCircle className="h-7 w-7 text-gold-400" />
        <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">Story</h1>
      </div>

      {/* Story circles: friends first, then public */}
      <div className="card p-4">
        <div className="flex gap-4 overflow-x-auto pb-1 scrollbar-thin">
          {profile && (
            <div className="w-16 shrink-0 text-center">
              {ownGroup ? (
                <button type="button" onClick={() => openViewer(ownGroup)} className="group block w-full">
                  <span className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full p-[2px] transition-transform group-hover:scale-105 ${circleRing}`}>
                    <span className="flex h-full w-full items-center justify-center rounded-full bg-ink-800 p-0.5">
                      <Avatar name={profile.full_name} id={profile.id} size="md" avatarUrl={profile.avatar_url || null} />
                    </span>
                  </span>
                  <span className="mt-1 block truncate text-[11px] text-ink-300">Your story</span>
                </button>
              ) : (
                <button type="button" onClick={() => onNavigate('camera')} className="group block w-full">
                  <span className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-dashed border-gold-500/50 transition-colors group-hover:border-gold-400">
                    <Avatar name={profile.full_name} id={profile.id} size="md" avatarUrl={profile.avatar_url || null} />
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-gold-500 text-ink-900">
                      <ImagePlus className="h-3 w-3" />
                    </span>
                  </span>
                  <span className="mt-1 block truncate text-[11px] text-ink-300">Your story</span>
                </button>
              )}
            </div>
          )}
          {friendGroups.map(renderCircle)}
          {friendGroups.length === 0 && !ownGroup && (
            <div className="flex h-14 items-center text-xs text-ink-500">Stories from friends will appear here.</div>
          )}
          {publicGroups.length > 0 && (
            <>
              <div className="mx-1 flex items-center">
                <span className="h-10 w-px bg-gold-500/15" />
              </div>
              {publicGroups.map(renderCircle)}
            </>
          )}
        </div>
        {publicGroups.length > 0 && (
          <p className="mt-2 px-1 text-[10px] uppercase tracking-[0.15em] text-gold-500/40">Public stories</p>
        )}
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
              rows={2}
              placeholder="Add to your story..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
            {mediaPreview && (
              <div className="relative overflow-hidden rounded-xl bg-ink-900">
                {mediaFile?.type.startsWith('video/') ? (
                  <video src={mediaPreview} controls playsInline className="max-h-72 w-full object-contain" />
                ) : (
                  <img src={mediaPreview} alt="" className="max-h-72 w-full object-cover" />
                )}
                <button type="button" onClick={clearMedia} className="absolute right-2 top-2 rounded-lg bg-black/60 p-1.5 hover:bg-black/80">
                  <X className="h-4 w-4 text-white" />
                </button>
              </div>
            )}
            <p className="text-xs text-ink-400">Who can see this?</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAudience('friends')}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${
                  audience === 'friends' ? 'border-gold-500 bg-gold-500/10 text-gold-300' : 'border-ink-600 text-ink-300 hover:border-ink-500'
                }`}
              >
                <Users className="h-4 w-4" /> Friends only
              </button>
              <button
                type="button"
                onClick={() => setAudience('public')}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${
                  audience === 'public' ? 'border-gold-500 bg-gold-500/10 text-gold-300' : 'border-ink-600 text-ink-300 hover:border-ink-500'
                }`}
              >
                <Globe className="h-4 w-4" /> Public
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => mediaInputRef.current?.click()}
                className="btn-ghost flex items-center gap-2"
              >
                <ImagePlus className="h-4 w-4" /> Photo / Video
              </button>
              <input ref={mediaInputRef} type="file" accept="image/*,video/*" className="hidden" onChange={chooseMedia} />
              <button
                onClick={shareStory}
                disabled={posting || (!mediaFile && !content.trim())}
                className="btn-gold ml-auto flex items-center gap-2 disabled:opacity-50"
              >
                {posting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Share
              </button>
            </div>
            {error && <p className="text-sm text-red-400">{error}</p>}
          </div>
        </div>
      </div>

      {/* Feed */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-gold-400" />
        </div>
      ) : stories.length === 0 ? (
        <div className="card p-12 text-center">
          <PlayCircle className="mx-auto mb-3 h-12 w-12 text-gold-500/30" />
          <p className="text-ink-300">No stories yet. Be the first to share!</p>
        </div>
      ) : (
        <div className="space-y-4 pb-20 lg:pb-0">
          {stories.map((story) => (
            <div key={story.id} className="card p-5">
              <div className="flex items-start gap-3">
                <button type="button" onClick={() => openViewerForPost(stories, story, allGroups, setViewerStart)} className="shrink-0">
                  <Avatar
                    name={story.author?.full_name ?? 'Unknown'}
                    id={story.author?.username ?? story.author_id}
                    size="md"
                    avatarUrl={story.author?.avatar_url || null}
                  />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-gold-200">{story.author?.full_name}</p>
                    {story.author?.username && <p className="text-xs text-ink-400">@{story.author.username}</p>}
                    <span className="text-xs text-ink-500">· {formatTime(story.created_at)}</span>
                    {story.author_id === profile?.id && (
                      <>
                        <span className="flex items-center gap-1 rounded-full border border-gold-500/30 px-2 py-0.5 text-[10px] text-gold-400">
                          {story.visibility === 'public' ? <Globe className="h-3 w-3" /> : <Users className="h-3 w-3" />}
                          {story.visibility === 'public' ? 'Public' : 'Friends'}
                        </span>
                        <button type="button" onClick={() => deleteStory(story)} className="ml-auto rounded-lg p-1.5 text-ink-500 transition-colors hover:bg-red-500/10 hover:text-red-400" aria-label="Remove Story">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                  {story.content && <p className="mt-1 whitespace-pre-wrap text-ink-100">{story.content}</p>}
                  {story.image_url && story.media_type === 'video' && (
                    <video
                      src={story.image_url}
                      controls
                      playsInline
                      className="mt-3 max-h-96 w-full rounded-xl bg-black object-contain"
                    />
                  )}
                  {story.image_url && story.media_type !== 'video' && (
                    <img src={story.image_url} alt="" className="mt-3 max-h-96 w-full rounded-xl object-cover" />
                  )}
                  <div className="mt-3 flex items-center gap-4">
                    <button
                      onClick={() => toggleLike(story)}
                      className={`flex items-center gap-1.5 text-sm transition-colors ${story.liked_by_me ? 'text-red-400' : 'text-ink-300 hover:text-red-400'}`}
                    >
                      <Heart className={`h-4 w-4 ${story.liked_by_me ? 'fill-current' : ''}`} />
                      {story.like_count}
                    </button>
                    <button className="flex items-center gap-1.5 text-sm text-ink-300 hover:text-gold-300">
                      <MessageCircle className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {viewerStart !== null && (
        <StoryViewer
          groups={allGroups}
          startGroup={viewerStart}
          onClose={() => setViewerStart(null)}
        />
      )}

    </div>
  );
}

function openViewerForPost(
  stories: StoryPost[],
  story: StoryPost,
  groups: StoryGroup[],
  setViewerStart: (n: number) => void,
) {
  const group = groups.find((g) => g.authorId === story.author_id);
  if (!group) return;
  const index = groups.findIndex((g) => g.authorId === story.author_id);
  if (index >= 0) setViewerStart(index);
  void stories;
}

function buildGroups(stories: StoryPost[], ownId: string) {
  const byAuthor = new Map<string, StoryGroup>();
  for (const story of stories) {
    let group = byAuthor.get(story.author_id);
    if (!group) {
      group = {
        authorId: story.author_id,
        name: story.author?.full_name ?? 'Unknown',
        username: story.author?.username ?? null,
        avatarUrl: story.author?.avatar_url || null,
        visibility: story.visibility,
        isOwn: story.author_id === ownId,
        posts: [],
      };
      byAuthor.set(story.author_id, group);
    }
    group.posts.push(story);
    if (story.visibility === 'public') group.visibility = 'public';
  }

  const ownGroup = ownId ? byAuthor.get(ownId) ?? null : null;
  const friendGroups: StoryGroup[] = [];
  const publicGroups: StoryGroup[] = [];
  for (const group of byAuthor.values()) {
    if (group.isOwn) continue;
    if (group.visibility === 'public') publicGroups.push(group);
    else friendGroups.push(group);
  }
  return { ownGroup, friendGroups, publicGroups };
}

function StoryViewer({
  groups,
  startGroup,
  onClose,
}: {
  groups: StoryGroup[];
  startGroup: number;
  onClose: () => void;
}) {
  const [groupIndex, setGroupIndex] = useState(startGroup);
  const [postIndex, setPostIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const pausedRef = useRef(false);

  const group = groups[groupIndex];
  const post = group?.posts[postIndex];

  const next = useCallback(() => {
    setProgress(0);
    const current = groups[groupIndex];
    if (postIndex + 1 < current.posts.length) {
      setPostIndex(postIndex + 1);
    } else if (groupIndex + 1 < groups.length) {
      setGroupIndex(groupIndex + 1);
      setPostIndex(0);
    } else {
      onClose();
    }
  }, [groups, groupIndex, postIndex, onClose]);

  const prev = useCallback(() => {
    setProgress(0);
    if (postIndex > 0) {
      setPostIndex(postIndex - 1);
    } else if (groupIndex > 0) {
      setGroupIndex(groupIndex - 1);
      setPostIndex(0);
    }
  }, [groupIndex, postIndex]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (!pausedRef.current) {
        setProgress((p) => {
          if (p + TICK_MS >= STORY_DURATION_MS) {
            next();
            return 0;
          }
          return p + TICK_MS;
        });
      }
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [next]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight') next();
      if (event.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, onClose]);

  if (!group || !post) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-sm">
      <div className="relative flex h-full w-full max-w-md flex-col">
        {/* Progress bars */}
        <div className="absolute inset-x-0 top-0 z-10 flex gap-1 p-3">
          {group.posts.map((_, i) => (
            <div key={i} className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-gold-400 transition-[width] duration-100 ease-linear"
                style={{ width: i < postIndex ? '100%' : i === postIndex ? `${(progress / STORY_DURATION_MS) * 100}%` : '0%' }}
              />
            </div>
          ))}
        </div>

        {/* Header */}
        <div className="absolute inset-x-0 top-0 z-10 flex items-center gap-3 px-4 pt-8">
          <Avatar name={group.name} id={group.authorId} size="sm" avatarUrl={group.avatarUrl} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">
              {group.isOwn ? 'Your story' : group.name}
              {!group.isOwn && <span className="ml-2 text-xs text-white/60">{formatTime(post.created_at)}</span>}
            </p>
            <p className="flex items-center gap-1 text-[11px] text-white/60">
              {group.visibility === 'public' ? <Globe className="h-3 w-3" /> : <Users className="h-3 w-3" />}
              {group.visibility === 'public' ? 'Public' : 'Friends only'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-white/10">
            <X className="h-5 w-5 text-white" />
          </button>
        </div>

        {/* Media */}
        <div className="flex flex-1 items-center justify-center overflow-hidden">
          {post.image_url && post.media_type === 'video' ? (
            <video
              key={post.id}
              src={post.image_url}
              autoPlay
              playsInline
              className="max-h-full w-full object-contain"
              onWaiting={() => { pausedRef.current = true; }}
              onPlaying={() => { pausedRef.current = false; }}
            />
          ) : (
            <img
              key={post.id}
              src={post.image_url ?? ''}
              alt=""
              className="max-h-full w-full object-contain"
              draggable={false}
            />
          )}
        </div>

        {/* Caption */}
        {post.content && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-6 pt-12">
            <p className="whitespace-pre-wrap text-center text-base text-white">{post.content}</p>
          </div>
        )}

        {/* Tap zones */}
        <button type="button" aria-label="Previous" onClick={prev} className="absolute inset-y-0 left-0 w-1/3 cursor-default" />
        <button type="button" aria-label="Next" onClick={next} className="absolute inset-y-0 right-0 w-2/3 cursor-default" />

        <div className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 opacity-30">
          <ChevronLeft className="h-6 w-6 text-white" />
        </div>
        <div className="pointer-events-none absolute bottom-24 right-4 flex items-center gap-1 text-[10px] uppercase tracking-widest text-white/30">
          <VideoIcon className="h-3 w-3" /> tap to skip
        </div>
      </div>
    </div>
  );
}
