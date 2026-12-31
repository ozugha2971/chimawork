import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Aperture, Camera as CameraIcon, Globe, Loader2, Send, Upload, Users, Video as VideoIcon, X } from 'lucide-react';
import type { PageId } from '../components/Layout';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';

const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

type Visibility = 'friends' | 'public';
type Destination = 'story' | 'bloody';

export default function Camera({ onPublished }: { onPublished?: (page: PageId) => void }) {
  const { profile } = useAuth();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [audience, setAudience] = useState<Visibility>('friends');
  const [destination, setDestination] = useState<Destination>('story');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    return () => {
      if (videoPreview) URL.revokeObjectURL(videoPreview);
    };
  }, [videoPreview]);

  const startCamera = async () => {
    try {
      setError('');
      const nextStream = await navigator.mediaDevices.getUserMedia({ video: true });
      setStream(nextStream);
      if (videoRef.current) {
        videoRef.current.srcObject = nextStream;
        await videoRef.current.play();
      }
    } catch {
      setError('Camera access denied or unavailable.');
    }
  };

  const stopCamera = () => {
    stream?.getTracks().forEach((track) => track.stop());
    setStream(null);
  };

  const takePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(video, 0, 0);
    setVideoFile(null);
    setVideoPreview(null);
    setPhoto(canvas.toDataURL('image/jpeg'));
  };

  const chooseVideo = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setError('Please choose a video file.');
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setError('Videos must be 100 MB or smaller.');
      return;
    }
    stopCamera();
    setError('');
    setPhoto(null);
    setVideoFile(file);
    setVideoPreview(URL.createObjectURL(file));
  };

  const clearMedia = () => {
    setPhoto(null);
    setVideoFile(null);
    setVideoPreview(null);
  };

  const share = async () => {
    if ((!photo && !videoFile) || !profile) return;
    setPosting(true);
    setError('');
    let uploadedPath = '';

    try {
      const file = videoFile ?? await (await fetch(photo!)).blob();
      const mediaType = videoFile ? 'video' : 'image';
      const extension = videoFile
        ? (videoFile.type.split('/')[1]?.split(';')[0] || 'mp4')
        : 'jpg';
      uploadedPath = `${profile.id}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage.from('posts').upload(uploadedPath, file, {
        contentType: file.type || (mediaType === 'video' ? 'video/mp4' : 'image/jpeg'),
        upsert: false,
      });
      if (uploadError) throw uploadError;

      const { error: postError } = await supabase.from('posts').insert({
        author_id: profile.id,
        content: caption.trim(),
        image_url: uploadedPath,
        media_type: mediaType,
        visibility: destination === 'bloody' ? 'public' : audience,
        destination,
        expires_at: destination === 'story' ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() : null,
      });
      if (postError) {
        await supabase.storage.from('posts').remove([uploadedPath]);
        throw postError;
      }

      stopCamera();
      clearMedia();
      setCaption('');
      onPublished?.(destination === 'bloody' ? 'bloody' : 'posts');
    } catch {
      setError('Could not share your media right now. Please try again.');
    } finally {
      setPosting(false);
    }
  };

  const hasMedia = Boolean(photo || videoFile);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <CameraIcon className="h-7 w-7 text-gold-400" />
        <div>
          <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">Create</h1>
          <p className="mt-1 text-sm text-ink-400">Add a photo or video to your story.</p>
        </div>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="card p-6">
        {!hasMedia ? (
          <>
            <div className="flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-ink-900">
              <video ref={videoRef} className="h-full w-full object-cover" playsInline muted />
              {!stream && <CameraIcon className="h-12 w-12 text-gold-500/30" />}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {!stream ? (
                <button type="button" onClick={startCamera} className="btn-gold flex items-center gap-2">
                  <CameraIcon className="h-4 w-4" /> Start Camera
                </button>
              ) : (
                <>
                  <button type="button" onClick={takePhoto} className="btn-gold flex items-center gap-2">
                    <Aperture className="h-4 w-4" /> Take Photo
                  </button>
                  <button type="button" onClick={stopCamera} className="btn-ghost">Stop</button>
                </>
              )}
              <button type="button" onClick={() => fileInputRef.current?.click()} className="btn-ghost flex items-center gap-2">
                <Upload className="h-4 w-4" /> Upload Video
              </button>
              <input ref={fileInputRef} type="file" accept="video/*" className="hidden" onChange={chooseVideo} />
            </div>
            <p className="mt-3 text-xs text-ink-500">Videos up to 100 MB are supported.</p>
          </>
        ) : (
          <>
            <div className="relative overflow-hidden rounded-xl bg-ink-900">
              {videoFile && videoPreview ? (
                <video src={videoPreview} controls playsInline className="max-h-[28rem] w-full object-contain" />
              ) : (
                <img src={photo ?? ''} alt="Captured" className="w-full" />
              )}
              <button type="button" onClick={clearMedia} className="absolute right-2 top-2 rounded-lg bg-black/60 p-2 hover:bg-black/80">
                <X className="h-4 w-4 text-white" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <textarea
                className="input-field resize-none"
                rows={2}
                placeholder="Add a caption..."
                value={caption}
                onChange={(event) => setCaption(event.target.value)}
              />
              <p className="text-xs text-ink-400">Where should this go?</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDestination('bloody')}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${destination === 'bloody' ? 'border-gold-500 bg-gold-500/10 text-gold-300' : 'border-ink-600 text-ink-300 hover:border-ink-500'}`}
                >
                  <VideoIcon className="h-4 w-4" /> Post to Bloody
                </button>
                <button
                  type="button"
                  onClick={() => setDestination('story')}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${destination === 'story' ? 'border-gold-500 bg-gold-500/10 text-gold-300' : 'border-ink-600 text-ink-300 hover:border-ink-500'}`}
                >
                  <Aperture className="h-4 w-4" /> Post to Story
                </button>
              </div>
              {destination === 'story' && <p className="text-xs text-ink-400">Who can see this?</p>}
              {destination === 'story' && <>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAudience('friends')}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${audience === 'friends' ? 'border-gold-500 bg-gold-500/10 text-gold-300' : 'border-ink-600 text-ink-300 hover:border-ink-500'}`}
                  >
                    <Users className="h-4 w-4" /> Friends only
                  </button>
                  <button
                    type="button"
                    onClick={() => setAudience('public')}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${audience === 'public' ? 'border-gold-500 bg-gold-500/10 text-gold-300' : 'border-ink-600 text-ink-300 hover:border-ink-500'}`}
                  >
                    <Globe className="h-4 w-4" /> Public
                  </button>
                </div>
                <p className="text-[11px] text-ink-500">Only friends can see it — or flip it to Public for everyone.</p>
              </>}
              <button type="button" onClick={share} disabled={posting} className="btn-gold flex items-center gap-2 disabled:opacity-50">
                {posting ? <Loader2 className="h-4 w-4 animate-spin" /> : videoFile ? <VideoIcon className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                Publish
              </button>
            </div>
          </>
        )}
        <canvas ref={canvasRef} className="hidden" />
      </div>
    </div>
  );
}
