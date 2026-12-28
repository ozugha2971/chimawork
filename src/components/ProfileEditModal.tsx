import { useState, useEffect } from 'react';
import { X, Loader2 } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';

export default function ProfileEditModal({ onClose }: { onClose: () => void }) {
  const { profile, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose]);

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);
    setError('');
    const { error } = await supabase.from('profiles').update({
      full_name: fullName,
      username,
      bio,
      avatar_url: avatarUrl,
    }).eq('id', profile.id);
    if (error) setError(error.message);
    else {
      await refreshProfile();
      onClose();
    }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div className="card p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-serif font-bold text-gold-300">Edit Profile</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-ink-700">
            <X className="w-5 h-5 text-ink-300" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="label">Full Name</label>
            <input className="input-field" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div>
            <label className="label">Username</label>
            <input className="input-field" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="@username" />
          </div>
          <div>
            <label className="label">Bio</label>
            <textarea className="input-field resize-none" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell the community about yourself..." />
          </div>
          <div>
            <label className="label">Avatar URL</label>
            <input className="input-field" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="https://..." />
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <button onClick={handleSave} disabled={saving} className="btn-gold w-full flex items-center justify-center gap-2 disabled:opacity-50">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}
