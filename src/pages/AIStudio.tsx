import { useEffect, useState } from 'react';
import { Sparkles, Loader2, Send, Wand2, Languages, Image as ImageIcon, AlertCircle, Check } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { formatTime } from '../lib/utils';

const LANGUAGES = [
  { code: 'es', label: 'Spanish' }, { code: 'fr', label: 'French' }, { code: 'de', label: 'German' },
  { code: 'ja', label: 'Japanese' }, { code: 'zh', label: 'Chinese' }, { code: 'ar', label: 'Arabic' },
  { code: 'hi', label: 'Hindi' }, { code: 'pt', label: 'Portuguese' },
];

const AVATAR_STYLES = [
  'Embossed gold portrait, black background, luxury aesthetic',
  'Royal gold crown, dark throne, dramatic lighting',
  'Neon gold cyberpunk warrior, black leather',
  'Golden phoenix, dark feathers, fire glow',
  'Art deco gold mask, black velvet, 1920s style',
  'Minimalist gold line art face, pure black background',
];

export default function AIStudio() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<'captions' | 'translate' | 'avatars'>('captions');
  const [captionText, setCaptionText] = useState('');
  const [captionResult, setCaptionResult] = useState('');
  const [captionLoading, setCaptionLoading] = useState(false);
  const [translateText, setTranslateText] = useState('');
  const [translateLang, setTranslateLang] = useState('es');
  const [translateResult, setTranslateResult] = useState('');
  const [translateLoading, setTranslateLoading] = useState(false);
  const [avatarPrompt, setAvatarPrompt] = useState('');
  const [avatarHistory, setAvatarHistory] = useState<any[]>([]);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!profile) return;
    supabase.from('ai_avatars').select('*').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(12)
      .then(({ data }) => { if (data) setAvatarHistory(data); });
  }, [profile]);

  const callAI = async (action: string, payload: Record<string, unknown>) => {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) throw new Error('Authentication required.');
    const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-chat`;
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: '', action, ...payload }),
    });
    if (!response.ok) throw new Error(`Request failed (${response.status})`);
    const data = await response.json();
    if (data.error) throw new Error(data.error);
    return data;
  };

  const handleCaption = async () => {
    if (!captionText.trim()) return;
    setCaptionLoading(true); setError('');
    try {
      const data = await callAI('caption', { text: captionText.trim() });
      setCaptionResult(data.response || data.message || 'No caption generated.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to generate caption'); }
    setCaptionLoading(false);
  };

  const handleTranslate = async () => {
    if (!translateText.trim()) return;
    setTranslateLoading(true); setError('');
    try {
      const data = await callAI('translate', { text: translateText.trim(), language: LANGUAGES.find((l) => l.code === translateLang)?.label ?? 'Spanish' });
      setTranslateResult(data.response || data.message || 'Translation failed.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to translate'); }
    setTranslateLoading(false);
  };

  const handleAvatar = async () => {
    if (!profile || !avatarPrompt.trim()) return;
    setAvatarLoading(true); setError('');
    try {
      const data = await callAI('avatar_prompt', { prompt: avatarPrompt.trim() });
      const resultUrl = data.response || data.message || '';
      await supabase.from('ai_avatars').insert({ user_id: profile.id, prompt: avatarPrompt.trim(), result_url: resultUrl });
      const { data: updated } = await supabase.from('ai_avatars').select('*').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(12);
      if (updated) setAvatarHistory(updated);
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to generate avatar'); }
    setAvatarLoading(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Wand2 className="w-7 h-7 text-gold-400" />
        <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">AI Studio</h1>
      </div>

      <div className="flex gap-2 flex-wrap">
        {([['captions', 'Smart Captions', Sparkles], ['translate', 'Auto-Translate', Languages], ['avatars', 'AI Avatars', ImageIcon]] as const).map(([id, label, Icon]) => (
          <button key={id} onClick={() => setTab(id)} className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-all flex items-center gap-2 ${tab === id ? 'bg-gradient-to-br from-gold-300 to-gold-500 text-ink-900 shadow-gold-sm' : 'bg-ink-700 text-ink-300'}`}>
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-400">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /><span>{error}</span>
        </div>
      )}

      {tab === 'captions' && (
        <div className="card p-6 space-y-4">
          <div>
            <label className="label">Post or image description</label>
            <textarea className="input-field resize-none" rows={4} value={captionText} onChange={(e) => setCaptionText(e.target.value)} placeholder="Describe your post..." />
          </div>
          <button onClick={handleCaption} disabled={!captionText.trim() || captionLoading} className="btn-gold flex items-center gap-2 disabled:opacity-50">
            {captionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} Generate Caption
          </button>
          {captionResult && (
            <div className="p-4 rounded-xl bg-ink-700/60 border border-gold-500/15">
              <div className="flex items-center gap-2 mb-2"><Check className="w-4 h-4 text-emerald-400" /><span className="text-xs text-emerald-400 font-medium uppercase tracking-wider">AI Caption</span></div>
              <p className="text-sm text-ink-100 whitespace-pre-wrap">{captionResult}</p>
              <button onClick={() => navigator.clipboard?.writeText(captionResult)} className="mt-3 text-xs text-gold-400 hover:text-gold-300 font-medium">Copy to clipboard</button>
            </div>
          )}
        </div>
      )}

      {tab === 'translate' && (
        <div className="card p-6 space-y-4">
          <div>
            <label className="label">Text to translate</label>
            <textarea className="input-field resize-none" rows={4} value={translateText} onChange={(e) => setTranslateText(e.target.value)} placeholder="Paste text..." />
          </div>
          <div>
            <label className="label">Target language</label>
            <div className="flex gap-2 flex-wrap">
              {LANGUAGES.map((l) => (
                <button key={l.code} onClick={() => setTranslateLang(l.code)} className={`px-3 py-2 rounded-xl text-xs font-medium transition-all ${translateLang === l.code ? 'bg-gold-500 text-ink-900' : 'bg-ink-700 text-ink-300'}`}>{l.label}</button>
              ))}
            </div>
          </div>
          <button onClick={handleTranslate} disabled={!translateText.trim() || translateLoading} className="btn-gold flex items-center gap-2 disabled:opacity-50">
            {translateLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Languages className="w-4 h-4" />} Translate
          </button>
          {translateResult && (
            <div className="p-4 rounded-xl bg-ink-700/60 border border-gold-500/15">
              <div className="flex items-center gap-2 mb-2"><Check className="w-4 h-4 text-emerald-400" /><span className="text-xs text-emerald-400 font-medium uppercase tracking-wider">{LANGUAGES.find((l) => l.code === translateLang)?.label} Translation</span></div>
              <p className="text-sm text-ink-100 whitespace-pre-wrap">{translateResult}</p>
            </div>
          )}
        </div>
      )}

      {tab === 'avatars' && (
        <div className="space-y-4">
          <div className="card p-6 space-y-4">
            <div>
              <label className="label">Describe your avatar</label>
              <textarea className="input-field resize-none" rows={3} value={avatarPrompt} onChange={(e) => setAvatarPrompt(e.target.value)} placeholder="e.g., Embossed gold portrait..." />
            </div>
            <div>
              <p className="text-xs text-gold-500/50 uppercase tracking-wider mb-2">Quick styles</p>
              <div className="flex gap-2 flex-wrap">
                {AVATAR_STYLES.map((s, i) => (
                  <button key={i} onClick={() => setAvatarPrompt(s)} className="px-3 py-2 rounded-xl text-xs text-ink-300 bg-ink-700 hover:bg-ink-600 hover:text-gold-300 transition-all text-left max-w-xs">{s}</button>
                ))}
              </div>
            </div>
            <button onClick={handleAvatar} disabled={!avatarPrompt.trim() || avatarLoading} className="btn-gold flex items-center gap-2 disabled:opacity-50">
              {avatarLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />} Generate Avatar
            </button>
          </div>
          {avatarHistory.length > 0 && (
            <div>
              <h2 className="text-lg font-serif font-semibold text-gold-300 mb-3">Your Avatar Gallery</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {avatarHistory.map((a) => (
                  <div key={a.id} className="card p-3">
                    <div className="aspect-square rounded-xl bg-ink-800 border border-gold-500/15 overflow-hidden mb-2 flex items-center justify-center">
                      {a.result_url?.startsWith('http') ? <img src={a.result_url} alt={a.prompt} className="w-full h-full object-cover" /> : <ImageIcon className="w-8 h-8 text-gold-500/30" />}
                    </div>
                    <p className="text-xs text-ink-300 line-clamp-2">{a.prompt}</p>
                    <p className="text-[10px] text-ink-500 mt-1">{formatTime(a.created_at)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
