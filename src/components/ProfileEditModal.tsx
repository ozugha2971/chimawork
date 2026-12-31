import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Camera, ImagePlus, Loader2, SlidersHorizontal, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';

type AvatarFilter = 'natural' | 'warm' | 'noir' | 'gold' | 'vivid';

const FILTERS: { id: AvatarFilter; label: string; css: string }[] = [
  { id: 'natural', label: 'Natural', css: 'none' },
  { id: 'warm', label: 'Warm', css: 'sepia(.25) saturate(1.25)' },
  { id: 'noir', label: 'Noir', css: 'grayscale(.9) contrast(1.15)' },
  { id: 'gold', label: 'Gold', css: 'sepia(.55) saturate(1.55) hue-rotate(350deg)' },
  { id: 'vivid', label: 'Vivid', css: 'saturate(1.55) contrast(1.08)' },
];

export default function ProfileEditModal({ onClose }: { onClose: () => void }) {
  const { profile, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState(profile?.avatar_url ?? null);
  const [filter, setFilter] = useState<AvatarFilter>('natural');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onEsc = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose]);

  useEffect(() => {
    return () => {
      if (avatarPreview?.startsWith('blob:')) URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview]);

  const chooseAvatar = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image for your avatar.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Avatar images must be 10 MB or smaller.');
      return;
    }
    if (avatarPreview?.startsWith('blob:')) URL.revokeObjectURL(avatarPreview);
    setError('');
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const uploadFilteredAvatar = async () => {
    if (!profile || !avatarFile || !avatarPreview) return null;
    const image = new Image();
    image.src = avatarPreview;
    await image.decode();
    const canvas = document.createElement('canvas');
    const size = Math.min(image.naturalWidth, image.naturalHeight);
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not process image');
    const filterCss = FILTERS.find((item) => item.id === filter)?.css ?? 'none';
    context.filter = filterCss;
    context.drawImage(image, (image.naturalWidth - size) / -2, (image.naturalHeight - size) / -2, image.naturalWidth, image.naturalHeight);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!blob) throw new Error('Could not process image');
    const path = `${profile.id}/avatar-${crypto.randomUUID()}.jpg`;
    const { error: uploadError } = await supabase.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
    if (uploadError) throw uploadError;
    return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
  };

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);
    setError('');
    try {
      const avatarUrl = avatarFile ? await uploadFilteredAvatar() : profile.avatar_url;
      const { error: updateError } = await supabase.from('profiles').update({ full_name: fullName.trim(), username: username.trim(), bio: bio.trim(), avatar_url: avatarUrl }).eq('id', profile.id);
      if (updateError) throw updateError;
      await refreshProfile();
      onClose();
    } catch {
      setError('Could not save your profile right now. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const selectedFilter = FILTERS.find((item) => item.id === filter)?.css ?? 'none';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div className="card max-h-[90vh] w-full max-w-md overflow-y-auto p-6" onClick={(event) => event.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-serif font-bold text-gold-300">Edit Profile</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1 hover:bg-ink-700"><X className="h-5 w-5 text-ink-300" /></button>
        </div>

        <div className="space-y-4">
          <div className="flex flex-col items-center">
            <div className="relative h-28 w-28 overflow-hidden rounded-full border-2 border-gold-500/40 bg-ink-700">
              {avatarPreview ? <img src={avatarPreview} alt="Avatar preview" className="h-full w-full object-cover" style={{ filter: selectedFilter }} /> : <div className="flex h-full items-center justify-center text-xs text-ink-400">No photo</div>}
            </div>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => galleryInputRef.current?.click()} className="btn-ghost flex items-center gap-2 px-3 py-2 text-xs"><ImagePlus className="h-4 w-4" /> Gallery</button>
              <button type="button" onClick={() => cameraInputRef.current?.click()} className="btn-ghost flex items-center gap-2 px-3 py-2 text-xs"><Camera className="h-4 w-4" /> Camera</button>
            </div>
            <input ref={galleryInputRef} type="file" accept="image/*" className="hidden" onChange={chooseAvatar} />
            <input ref={cameraInputRef} type="file" accept="image/*" capture="user" className="hidden" onChange={chooseAvatar} />
          </div>

          {avatarFile && <div><p className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.15em] text-gold-500/70"><SlidersHorizontal className="h-3.5 w-3.5" /> Choose a look</p><div className="grid grid-cols-5 gap-2">{FILTERS.map((item) => <button key={item.id} type="button" onClick={() => setFilter(item.id)} className={`rounded-lg border p-1 text-[10px] ${filter === item.id ? 'border-gold-400 text-gold-300' : 'border-ink-600 text-ink-400'}`}><span className="mb-1 block h-8 rounded-md bg-gradient-to-br from-gold-300/60 to-ink-600" style={{ filter: item.css }} />{item.label}</button>)}</div></div>}

          <div><label className="label">Full Name</label><input className="input-field" value={fullName} onChange={(event) => setFullName(event.target.value)} /></div>
          <div><label className="label">Username</label><input className="input-field" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="username" /></div>
          <div><label className="label">Bio</label><textarea className="input-field resize-none" rows={3} value={bio} onChange={(event) => setBio(event.target.value)} placeholder="Tell the community about yourself..." /></div>

          {error && <p className="text-sm text-red-400">{error}</p>}
          <button type="button" onClick={handleSave} disabled={saving} className="btn-gold flex w-full items-center justify-center gap-2 disabled:opacity-50">{saving && <Loader2 className="h-4 w-4 animate-spin" />} Save Changes</button>
        </div>
      </div>
    </div>
  );
}
