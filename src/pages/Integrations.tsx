import { useEffect, useState } from 'react';
import { Headphones, Music, Youtube, Twitch, Loader2, Check, X, Play } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';

const PLATFORMS = [
  { id: 'spotify', label: 'Spotify', icon: Music, color: 'from-green-400 to-green-600', desc: 'Share what you are listening to' },
  { id: 'youtube', label: 'YouTube', icon: Youtube, color: 'from-red-400 to-red-600', desc: 'Showcase your videos and livestreams' },
  { id: 'twitch', label: 'Twitch', icon: Twitch, color: 'from-purple-400 to-purple-600', desc: 'Link your streaming channel' },
] as const;

export default function Integrations() {
  const { profile } = useAuth();
  const [integrations, setIntegrations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState<string | null>(null);

  const load = async () => {
    if (!profile) return;
    setLoading(true);
    const { data } = await supabase.from('user_integrations').select('*').eq('user_id', profile.id);
    setIntegrations(data ?? []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [profile]);

  const toggle = async (platform: string) => {
    if (!profile) return;
    setConnecting(platform);
    const existing = integrations.find((i) => i.platform === platform);
    if (existing) {
      await supabase.from('user_integrations').delete().eq('id', existing.id);
    } else {
      await supabase.from('user_integrations').insert({
        user_id: profile.id,
        platform,
        connected: true,
        display_name: profile.full_name,
      });
    }
    setConnecting(null);
    load();
  };

  const isConnected = (platform: string) => integrations.some((i) => i.platform === platform);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Headphones className="w-7 h-7 text-gold-400" />
        <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">Integrations</h1>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 text-gold-400 animate-spin" /></div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {PLATFORMS.map((p) => {
            const Icon = p.icon;
            const connected = isConnected(p.id);
            return (
              <div key={p.id} className="card card-hover p-5">
                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${p.color} flex items-center justify-center mb-4`}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <h3 className="font-serif font-semibold text-gold-200 text-lg">{p.label}</h3>
                <p className="text-sm text-ink-300 mt-1">{p.desc}</p>
                <div className="flex items-center justify-between mt-4">
                  {connected ? (
                    <span className="chip chip-emerald"><Check className="w-3.5 h-3.5" /> Connected</span>
                  ) : (
                    <span className="chip bg-ink-700 text-ink-400 border border-ink-600">Not connected</span>
                  )}
                  <button
                    onClick={() => toggle(p.id)}
                    disabled={connecting === p.id}
                    className={connected ? 'btn-danger py-2 text-sm' : 'btn-gold py-2 text-sm flex items-center gap-1.5'}
                  >
                    {connecting === p.id ? <Loader2 className="w-4 h-4 animate-spin" /> : connected ? <X className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    {connected ? 'Disconnect' : 'Connect'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {integrations.length > 0 && (
        <div className="card p-6">
          <h2 className="text-lg font-serif font-semibold text-gold-300 mb-4">Your Connected Activity</h2>
          <div className="space-y-3">
            {integrations.map((i) => {
              const p = PLATFORMS.find((pl) => pl.id === i.platform);
              if (!p) return null;
              const Icon = p.icon;
              return (
                <div key={i.id} className="flex items-center gap-3 p-3 rounded-xl bg-ink-700/40">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${p.color} flex items-center justify-center`}>
                    <Icon className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-gold-200">{p.label}</p>
                    <p className="text-xs text-ink-300">{i.display_name || 'Connected'}</p>
                  </div>
                  <span className="chip chip-emerald"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
