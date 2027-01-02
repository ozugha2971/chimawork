import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Aperture, Camera as CameraIcon, ChevronLeft, CircleStop, FlipHorizontal, Globe, ImagePlus, Loader2, Send, Sparkles, Trash2, Upload, Users, Video as VideoIcon, X, Zap } from 'lucide-react';
import type { PageId } from '../components/Layout';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';

const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
type Visibility = 'friends' | 'public';
type Destination = 'story' | 'bloody';
type MediaKind = 'image' | 'video';
type CameraMode = 'photo' | 'video';

export default function Camera({ onPublished, onClose }: { onPublished?: (page: PageId) => void; onClose?: () => void }) {
  const { profile } = useAuth();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [mode, setMode] = useState<CameraMode>('photo');
  const [recording, setRecording] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mediaKind, setMediaKind] = useState<MediaKind | null>(null);
  const [caption, setCaption] = useState('');
  const [audience, setAudience] = useState<Visibility>('friends');
  const [destination, setDestination] = useState<Destination>('story');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    return () => {
      stream?.getTracks().forEach((track) => track.stop());
      if (previewUrl?.startsWith('blob:')) URL.revokeObjectURL(previewUrl);
    };
  }, [stream, previewUrl]);

  const startCamera = async () => {
    try {
      setError('');
      const nextStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: mode === 'video' });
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
    recorderRef.current?.stop();
    recorderRef.current = null;
    stream?.getTracks().forEach((track) => track.stop());
    setStream(null);
    setRecording(false);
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
    setSelectedFile(null);
    setPreviewUrl(null);
    setMediaKind('image');
    setCapturedPhoto(canvas.toDataURL('image/jpeg', 0.9));
    stopCamera();
  };

  const startRecording = () => {
    if (!stream || recording) return;
    if (!MediaRecorder.isTypeSupported('video/webm')) {
      setError('Video recording is not supported in this browser. Upload a video instead.');
      return;
    }
    chunksRef.current = [];
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data); };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: 'video/webm' });
      const file = new File([blob], 'bloody-capture.webm', { type: 'video/webm' });
      setSelectedFile(file);
      setCapturedPhoto(null);
      setMediaKind('video');
      setPreviewUrl(URL.createObjectURL(file));
    };
    recorder.start();
    recorderRef.current = recorder;
    setRecording(true);
  };

  const stopRecording = () => {
    if (!recorderRef.current) return;
    recorderRef.current.stop();
    stream?.getTracks().forEach((track) => track.stop());
    setStream(null);
    setRecording(false);
  };

  const chooseMedia = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) {
      setError('Please choose a photo or video.');
      return;
    }
    if (file.size > (isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES)) {
      setError(isVideo ? 'Videos must be 100 MB or smaller.' : 'Photos must be 10 MB or smaller.');
      return;
    }
    setError('');
    stopCamera();
    setSelectedFile(file);
    setCapturedPhoto(null);
    setMediaKind(isVideo ? 'video' : 'image');
    setPreviewUrl(URL.createObjectURL(file));
  };

  const clearMedia = () => {
    setSelectedFile(null);
    setCapturedPhoto(null);
    setMediaKind(null);
    setPreviewUrl(null);
    setCaption('');
  };

  const publish = async () => {
    if ((!selectedFile && !capturedPhoto) || !profile || !mediaKind) return;
    setPosting(true);
    setError('');
    let uploadedPath = '';
    try {
      const file = selectedFile ?? await (await fetch(capturedPhoto!)).blob();
      const extension = mediaKind === 'video' ? (file.type.split('/')[1]?.split(';')[0] || 'webm') : 'jpg';
      uploadedPath = `${profile.id}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from('posts').upload(uploadedPath, file, {
        contentType: file.type || (mediaKind === 'video' ? 'video/webm' : 'image/jpeg'),
        upsert: false,
      });
      if (uploadError) throw uploadError;
      const { error: postError } = await supabase.from('posts').insert({
        author_id: profile.id,
        content: caption.trim(),
        image_url: uploadedPath,
        media_type: mediaKind,
        visibility: destination === 'bloody' ? 'public' : audience,
        destination,
        expires_at: destination === 'story' ? new Date(Date.now() + 36 * 60 * 60 * 1000).toISOString() : null,
      });
      if (postError) {
        await supabase.storage.from('posts').remove([uploadedPath]);
        throw postError;
      }
      stopCamera();
      clearMedia();
      onPublished?.(destination === 'bloody' ? 'bloody' : 'posts');
    } catch {
      setError('Could not publish your media right now. Please try again.');
    } finally {
      setPosting(false);
    }
  };

  const mediaPreview = previewUrl ?? capturedPhoto;
  const hasMedia = Boolean(mediaPreview);

  if (hasMedia) {
    return (
      <div className="fixed inset-0 z-50 flex min-h-screen flex-col overflow-y-auto bg-black p-4">
        <div className="flex items-center gap-3"><button type="button" onClick={clearMedia} className="rounded-lg p-2 text-ink-300 hover:bg-ink-700"><ChevronLeft className="h-5 w-5" /></button><div><h1 className="text-2xl font-serif font-bold text-gold-300">Edit your capture</h1><p className="text-sm text-ink-400">Add a caption, then choose where it belongs.</p></div></div>
        <div className="relative flex min-h-0 flex-1 overflow-hidden rounded-[2rem] border border-gold-500/20 bg-black shadow-2xl">
          {mediaKind === 'video' ? <video src={mediaPreview ?? ''} controls playsInline autoPlay className="h-full w-full object-cover" /> : <img src={mediaPreview ?? ''} alt="Capture preview" className="h-full w-full object-cover" />}
          <button type="button" onClick={clearMedia} className="absolute right-3 top-3 rounded-full bg-black/60 p-2 text-white hover:bg-black/80"><Trash2 className="h-4 w-4" /></button>
        </div>
        <div className="card space-y-4 p-5">
          <textarea className="input-field resize-none" rows={3} placeholder="Write a caption or add hashtags..." value={caption} onChange={(event) => setCaption(event.target.value)} />
          <div><p className="mb-2 text-xs uppercase tracking-[0.14em] text-gold-500/70">Destination</p><div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => setDestination('bloody')} className={`rounded-xl border p-3 text-left text-sm ${destination === 'bloody' ? 'border-gold-400 bg-gold-500/10 text-gold-200' : 'border-ink-600 text-ink-300'}`}><span className="flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4" /> Post to Bloody</span><span className="mt-1 block text-xs text-ink-400">Public global feed</span></button><button type="button" onClick={() => setDestination('story')} className={`rounded-xl border p-3 text-left text-sm ${destination === 'story' ? 'border-gold-400 bg-gold-500/10 text-gold-200' : 'border-ink-600 text-ink-300'}`}><span className="flex items-center gap-2 font-semibold"><Aperture className="h-4 w-4" /> Post to Story</span><span className="mt-1 block text-xs text-ink-400">Disappears after 24 hours</span></button></div></div>
          {destination === 'story' && <div className="flex gap-2"><button type="button" onClick={() => setAudience('friends')} className={`flex-1 rounded-xl border px-3 py-2 text-sm ${audience === 'friends' ? 'border-gold-400 text-gold-200' : 'border-ink-600 text-ink-300'}`}><Users className="mr-1 inline h-4 w-4" /> Friends only</button><button type="button" onClick={() => setAudience('public')} className={`flex-1 rounded-xl border px-3 py-2 text-sm ${audience === 'public' ? 'border-gold-400 text-gold-200' : 'border-ink-600 text-ink-300'}`}><Globe className="mr-1 inline h-4 w-4" /> Everyone</button></div>}
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button type="button" onClick={publish} disabled={posting} className="btn-gold flex w-full items-center justify-center gap-2 disabled:opacity-50">{posting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Publish</button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex min-h-screen flex-col overflow-hidden bg-black p-4">
      <div className="mb-4 flex items-center justify-between"><div><p className="text-xs uppercase tracking-[0.2em] text-gold-500/70">BLOODLINE CAMERA</p><h1 className="text-2xl font-serif font-bold text-gold-300">Create something alive</h1></div><button type="button" onClick={() => mediaInputRef.current?.click()} className="rounded-full border border-gold-500/25 p-3 text-gold-300 hover:bg-gold-500/10" aria-label="Open gallery"><ImagePlus className="h-5 w-5" /></button></div>
      {error && <p className="mb-3 text-sm text-red-400">{error}</p>}
      <div className="relative flex min-h-0 flex-1 overflow-hidden rounded-[2rem] border border-gold-500/20 bg-black shadow-2xl">
        <video ref={videoRef} className="h-full w-full object-cover" playsInline muted />
        {!stream && <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-ink-800 via-ink-900 to-black"><CameraIcon className="h-14 w-14 text-gold-400/40" /><p className="mt-3 text-sm text-ink-400">Camera ready when you are</p></div>}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4"><button type="button" onClick={() => onClose?.()} className="rounded-full bg-black/35 p-2 text-white"><X className="h-5 w-5" /></button><div className="flex gap-2"><button type="button" className="rounded-full bg-black/35 p-2 text-white"><Zap className="h-5 w-5" /></button><button type="button" className="rounded-full bg-black/35 p-2 text-white"><FlipHorizontal className="h-5 w-5" /></button></div></div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent px-5 pb-5 pt-20"><div className="mb-5 flex justify-center gap-5 text-xs font-semibold uppercase tracking-[0.18em]"><button type="button" onClick={() => setMode('video')} className={mode === 'video' ? 'text-gold-300' : 'text-white/55'}>Video</button><button type="button" onClick={() => setMode('photo')} className={mode === 'photo' ? 'text-gold-300' : 'text-white/55'}>Photo</button></div><div className="flex items-center justify-between"><button type="button" onClick={() => mediaInputRef.current?.click()} className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-white"><ImagePlus className="h-5 w-5" /></button><button type="button" onClick={() => { if (!stream) void startCamera(); else if (mode === 'photo') takePhoto(); else if (recording) stopRecording(); else startRecording(); }} className={`flex h-20 w-20 items-center justify-center rounded-full border-4 ${recording ? 'border-red-400 bg-red-500/25' : 'border-white bg-white/15'}`}>{recording ? <CircleStop className="h-9 w-9 text-red-300" /> : mode === 'video' ? <VideoIcon className="h-7 w-7 text-white" /> : <span className="h-14 w-14 rounded-full bg-white" />}</button><button type="button" onClick={stopCamera} className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-white"><CameraIcon className="h-5 w-5" /></button></div><p className="mt-4 text-center text-xs text-white/55">{recording ? 'Tap the red button to finish recording' : stream ? (mode === 'video' ? 'Tap to record a Bloody' : 'Tap to capture a photo') : 'Tap the shutter to start your camera'}</p></div>
      </div>
      <input ref={mediaInputRef} type="file" accept="image/*,video/*" className="hidden" onChange={chooseMedia} />
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
