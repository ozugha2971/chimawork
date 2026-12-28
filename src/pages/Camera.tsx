import { useRef, useState } from 'react';
import { Camera as CameraIcon, Loader2, Send, X, Aperture } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';

export default function Camera() {
  const { profile } = useAuth();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');

  const startCamera = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true });
      setStream(s);
      if (videoRef.current) {
        videoRef.current.srcObject = s;
        videoRef.current.play();
      }
    } catch {
      setError('Camera access denied or unavailable.');
    }
  };

  const stopCamera = () => {
    stream?.getTracks().forEach((t) => t.stop());
    setStream(null);
  };

  const takePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    setPhoto(canvas.toDataURL('image/jpeg'));
  };

  const share = async () => {
    if (!photo || !profile) return;
    setPosting(true);
    const fileName = `${profile.id}-${Date.now()}.jpg`;
    const blob = await (await fetch(photo)).blob();
    const { data } = await supabase.storage.from('posts').upload(fileName, blob, { contentType: 'image/jpeg' });
    let url = photo;
    if (data) {
      url = supabase.storage.from('posts').getPublicUrl(data.path).data.publicUrl;
    }
    await supabase.from('posts').insert({
      author_id: profile.id,
      content: caption.trim() || null,
      image_url: url,
    });
    setPosting(false);
    setPhoto(null);
    setCaption('');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <CameraIcon className="w-7 h-7 text-gold-400" />
        <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">Camera</h1>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="card p-6">
        {!photo ? (
          <>
            <div className="aspect-video rounded-xl bg-ink-900 overflow-hidden flex items-center justify-center">
              <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
              {!stream && <CameraIcon className="w-12 h-12 text-gold-500/30" />}
            </div>
            <div className="flex gap-2 mt-4">
              {!stream ? (
                <button onClick={startCamera} className="btn-gold flex items-center gap-2">
                  <CameraIcon className="w-4 h-4" /> Start Camera
                </button>
              ) : (
                <>
                  <button onClick={takePhoto} className="btn-gold flex items-center gap-2">
                    <Aperture className="w-4 h-4" /> Take Photo
                  </button>
                  <button onClick={stopCamera} className="btn-ghost">Stop</button>
                </>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="relative">
              <img src={photo} alt="Captured" className="w-full rounded-xl" />
              <button onClick={() => setPhoto(null)} className="absolute top-2 right-2 p-2 rounded-lg bg-black/60 hover:bg-black/80">
                <X className="w-4 h-4 text-white" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <textarea
                className="input-field resize-none"
                rows={2}
                placeholder="Add a caption..."
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
              />
              <button onClick={share} disabled={posting} className="btn-gold flex items-center gap-2 disabled:opacity-50">
                {posting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Share to Feed
              </button>
            </div>
          </>
        )}
        <canvas ref={canvasRef} className="hidden" />
      </div>
    </div>
  );
}
