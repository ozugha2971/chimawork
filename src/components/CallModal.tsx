import { useState, useEffect, useRef, useCallback } from 'react';
import { X, Mic, MicOff, Video, VideoOff, PhoneOff } from 'lucide-react';
import Avatar from './Avatar';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';

export type CallType = 'audio' | 'video';

type SignalMessage = {
  type: 'offer' | 'answer' | 'ice-candidate' | 'call-end' | 'call-reject';
  data?: string;
};

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
];

export default function CallModal({
  name,
  userId,
  avatarUrl,
  callType,
  onClose,
}: {
  name: string;
  userId: string;
  avatarUrl?: string | null;
  callType: CallType;
  onClose: () => void;
}) {
  const { profile } = useAuth();
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [status, setStatus] = useState<'connecting' | 'active' | 'ended' | 'rejected'>('connecting');
  const [errorMessage, setErrorMessage] = useState('');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const isCallerRef = useRef(true);

  const cleanup = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }
    // Clean up old signals
    if (profile) {
      supabase.from('call_signals')
        .delete()
        .or(`caller_id.eq.${profile.id},target_id.eq.${profile.id}`)
        .then(() => {});
    }
  }, [profile]);

  const sendSignal = useCallback(async (msg: SignalMessage) => {
    if (!profile) return;
    await supabase.from('call_signals').insert({
      caller_id: profile.id,
      target_id: userId,
      message_type: msg.type,
      data: msg.data ?? '',
      call_type: callType,
    });
  }, [profile, userId]);

  const setupPeerConnection = useCallback(async () => {
    if (!profile) return;
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    pcRef.current = pc;

    pc.ontrack = (event) => {
      const stream = event.streams[0];
      remoteStreamRef.current = stream;
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = stream;
      }
      if (stream.getVideoTracks().length > 0) {
        setStatus('active');
      } else {
        setStatus('active');
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal({ type: 'ice-candidate', data: JSON.stringify(event.candidate) });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        setStatus('active');
      } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
        setStatus('ended');
        setTimeout(() => { cleanup(); onClose(); }, 1000);
      }
    };

    // Get local media
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: callType === 'video',
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });
    } catch (err) {
      setErrorMessage('Could not access camera/microphone. Please check permissions.');
      setStatus('ended');
      setTimeout(() => { cleanup(); onClose(); }, 2000);
      return;
    }

    // Listen for signals
    const channel = supabase
      .channel(`call-${userId}-${profile.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'call_signals', filter: `target_id=eq.${profile.id}` },
        async (payload) => {
          const row = payload.new as { caller_id: string; message_type: string; data: string };
          if (row.caller_id !== userId) return;

          const msg: SignalMessage = { type: row.message_type as SignalMessage['type'], data: row.data };

          if (msg.type === 'answer' && pcRef.current) {
            await pcRef.current.setRemoteDescription(JSON.parse(msg.data!));
          } else if (msg.type === 'ice-candidate' && pcRef.current) {
            try {
              await pcRef.current.addIceCandidate(JSON.parse(msg.data!));
            } catch { /* ignore */ }
          } else if (msg.type === 'call-end') {
            setStatus('ended');
            setTimeout(() => { cleanup(); onClose(); }, 800);
          } else if (msg.type === 'call-reject') {
            setStatus('rejected');
            setTimeout(() => { cleanup(); onClose(); }, 1500);
          }
        }
      )
      .subscribe();

    channelRef.current = channel;

    // If caller, create and send offer
    if (isCallerRef.current) {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await sendSignal({ type: 'offer', data: JSON.stringify(offer) });
    }
  }, [profile, userId, callType, sendSignal, cleanup, onClose]);

  // Check if we're the caller or callee and listen for incoming offers
  useEffect(() => {
    if (!profile) return;

    // Determine caller: the one who initiated (we always are in this flow)
    isCallerRef.current = true;

    // Check for existing incoming offer from this user
    const checkIncoming = async () => {
      const { data: existing } = await supabase
        .from('call_signals')
        .select('data, created_at')
        .eq('caller_id', userId)
        .eq('target_id', profile.id)
        .eq('message_type', 'offer')
        .gt('created_at', new Date(Date.now() - 90_000).toISOString())
        .order('created_at', { ascending: false })
        .limit(1);

      if (existing && existing.length > 0) {
        // We're the callee - answer the call
        isCallerRef.current = false;
        await setupPeerConnection();
        const pc = pcRef.current;
        if (pc && existing[0].data) {
          await pc.setRemoteDescription(JSON.parse(existing[0].data));
          const { data: candidates } = await supabase
            .from('call_signals')
            .select('data')
            .eq('caller_id', userId)
            .eq('target_id', profile.id)
            .eq('message_type', 'ice-candidate')
            .gt('created_at', new Date(Date.now() - 90_000).toISOString())
            .order('created_at', { ascending: true });
          for (const candidate of candidates ?? []) {
            if (!candidate.data || !pcRef.current) continue;
            try {
              await pcRef.current.addIceCandidate(JSON.parse(candidate.data));
            } catch { /* ignore an expired candidate */ }
          }
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendSignal({ type: 'answer', data: JSON.stringify(answer) });
        }
      } else {
        // We're the caller - initiate the call
        await setupPeerConnection();
      }
    };

    checkIncoming();

    return () => { cleanup(); };
  }, [profile, userId, setupPeerConnection, sendSignal, cleanup]);

  // Duration timer
  useEffect(() => {
    if (status === 'active') {
      timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [status]);

  const formatDuration = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const handleEnd = () => {
    sendSignal({ type: 'call-end' });
    setStatus('ended');
    setTimeout(() => { cleanup(); onClose(); }, 800);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => { t.enabled = !next; });
    }
  };

  const toggleCamera = () => {
    const next = !cameraOff;
    setCameraOff(next);
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((t) => { t.enabled = !next; });
    }
  };

  const isVideo = callType === 'video';
  const hasRemoteVideo = (remoteStreamRef.current?.getVideoTracks().length ?? 0) > 0;

  return (
    <div className="fixed inset-0 z-[60] bg-ink-900/95 backdrop-blur-md flex flex-col items-center justify-center animate-fade-in">
      {/* Close button */}
      <button
        onClick={handleEnd}
        className="absolute top-6 right-6 text-ink-300 hover:text-gold-400 transition-colors z-10"
      >
        <X className="w-6 h-6" />
      </button>

      {/* Remote video / avatar area */}
      <div className="flex-1 flex items-center justify-center w-full">
        {isVideo && hasRemoteVideo && status === 'active' ? (
          <div className="w-full max-w-3xl aspect-video bg-ink-800 rounded-2xl flex items-center justify-center relative overflow-hidden mx-4 shadow-embossed">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover rounded-2xl"
            />
            {/* Self view */}
            <div className="absolute bottom-4 right-4 w-32 h-24 bg-ink-700 rounded-lg border border-gold-500/20 overflow-hidden shadow-gold">
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            </div>
            <div className="absolute top-4 left-4 flex items-center gap-2">
              <span className="badge-gold">{name}</span>
            </div>
          </div>
        ) : (
          <div className="text-center">
            <div className="relative inline-block mx-auto">
              <Avatar
                name={name}
                id={userId}
                size="xl"
                avatarUrl={avatarUrl}
              />
              {status === 'connecting' && (
                <div className="absolute inset-0 rounded-full border-4 border-gold-400/30 border-t-gold-400 animate-spin" />
              )}
            </div>
            <h2 className="text-2xl font-serif font-semibold text-gold-300 mt-6 embossed-text">{name}</h2>
            <p className="text-ink-300 mt-2">
              {status === 'connecting' && 'Connecting...'}
              {status === 'active' && formatDuration(duration)}
              {status === 'ended' && 'Call ended'}
              {status === 'rejected' && 'Call declined'}
            </p>
            {errorMessage && (
              <p className="text-red-400 text-sm mt-2 max-w-xs">{errorMessage}</p>
            )}
            {status === 'active' && (
              <div className="flex items-center justify-center gap-1.5 mt-2">
                <span className={`w-2 h-2 rounded-full ${isVideo ? 'bg-gold-400' : 'bg-emerald-400'} animate-pulse`} />
                <span className="text-xs text-ink-400 uppercase tracking-wider">
                  {isVideo ? 'Video call' : 'Audio call'}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Call controls */}
      {status !== 'ended' && status !== 'rejected' && (
        <div className="pb-12 flex items-center gap-4">
          {isVideo && (
            <button
              onClick={toggleCamera}
              className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-200 ${
                cameraOff ? 'bg-ink-700 text-ink-300 shadow-embossed-sm' : 'bg-gold-500 text-ink-900 hover:bg-gold-400 shadow-gold'
              }`}
            >
              {cameraOff ? <VideoOff className="w-6 h-6" /> : <Video className="w-6 h-6" />}
            </button>
          )}
          <button
            onClick={toggleMute}
            className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-200 ${
              muted ? 'bg-ink-700 text-ink-300 shadow-embossed-sm' : 'bg-gold-500 text-ink-900 hover:bg-gold-400 shadow-gold'
            }`}
          >
            {muted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
          </button>
          <button
            onClick={handleEnd}
            className="w-16 h-16 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center transition-all duration-200 hover:scale-105 shadow-lg shadow-red-500/30"
          >
            <PhoneOff className="w-7 h-7" />
          </button>
        </div>
      )}

      {(status === 'ended' || status === 'rejected') && (
        <div className="pb-12 text-center">
          <p className="text-ink-400 text-sm">
            {status === 'rejected' ? 'Call declined' : 'Call ended'}
          </p>
        </div>
      )}
    </div>
  );
}
