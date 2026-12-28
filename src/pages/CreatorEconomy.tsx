import { useEffect, useState } from 'react';
import { Coins, Gift, Award, Crown, Star, Loader2, Send, Sparkles, Plus, X, BadgeCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { formatTime } from '../lib/utils';
import Avatar from '../components/Avatar';

const TIP_AMOUNTS = [10, 25, 50, 100];

export default function CreatorEconomy() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<'tips' | 'badges'>('tips');
  const [creators, setCreators] = useState<any[]>([]);
  const [tips, setTips] = useState<any[]>([]);
  const [badges, setBadges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tipTarget, setTipTarget] = useState<string | null>(null);
  const [tipAmount, setTipAmount] = useState(10);
  const [tipMessage, setTipMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [showMint, setShowMint] = useState(false);
  const [mintForm, setMintForm] = useState({ name: '', description: '', rarity: 'common' as 'common' | 'rare' | 'legendary', mint_price: 10 });

  const load = async () => {
    setLoading(true);
    const [c, t, b] = await Promise.all([
      supabase.from('profiles').select('id, full_name, avatar_url, username, blood_points, is_verified_creator').order('blood_points', { ascending: false }).limit(20),
      supabase.from('tips').select('id, amount, message, created_at, sender:profiles!tips_sender_id_fkey(full_name, avatar_url), receiver:profiles!tips_receiver_id_fkey(full_name)').order('created_at', { ascending: false }).limit(20),
      supabase.from('nft_badges').select('id, name, description, rarity, mint_price, created_at, creator:profiles!nft_badges_creator_id_fkey(full_name)').order('created_at', { ascending: false }).limit(20),
    ]);
    if (c.data) setCreators(c.data);
    if (t.data) setTips(t.data);
    if (b.data) setBadges(b.data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const sendTip = async () => {
    if (!profile || !tipTarget) return;
    setSending(true);
    await supabase.from('tips').insert({ sender_id: profile.id, receiver_id: tipTarget, amount: tipAmount, message: tipMessage.trim() || null });
    await supabase.rpc('award_blood_points', { p_user_id: profile.id, p_amount: tipAmount / 10, p_reason: 'tip_sent' });
    await supabase.rpc('award_blood_points', { p_user_id: tipTarget, p_amount: tipAmount, p_reason: 'tip_received' });
    setTipTarget(null);
    setTipMessage('');
    setSending(false);
    load();
  };

  const mintBadge = async () => {
    if (!profile || !mintForm.name.trim()) return;
    await supabase.from('nft_badges').insert({
      creator_id: profile.id,
      name: mintForm.name.trim(),
      description: mintForm.description.trim() || null,
      rarity: mintForm.rarity,
      mint_price: mintForm.mint_price,
    });
    setMintForm({ name: '', description: '', rarity: 'common', mint_price: 10 });
    setShowMint(false);
    load();
  };

  const rarityColors: Record<string, string> = {
    common: 'chip-gold',
    rare: 'bg-blue-500/15 text-blue-300 border border-blue-500/20',
    legendary: 'bg-purple-500/15 text-purple-300 border border-purple-500/20',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Coins className="w-7 h-7 text-gold-400" />
        <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">Creator Economy</h1>
      </div>

      <div className="flex gap-2">
        {([['tips', 'Tips', Gift], ['badges', 'NFT Badges', Award]] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-all flex items-center gap-2 ${tab === id ? 'bg-gradient-to-br from-gold-300 to-gold-500 text-ink-900 shadow-gold-sm' : 'bg-ink-700 text-ink-300'}`}
          >
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      {tab === 'tips' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div>
            <h2 className="text-lg font-serif font-semibold text-gold-300 mb-3">Top Creators</h2>
            <div className="space-y-3">
              {loading ? (
                <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 text-gold-400 animate-spin" /></div>
              ) : (
                creators.map((c) => (
                  <div key={c.id} className="card p-4 flex items-center gap-3">
                    <Avatar name={c.full_name} id={c.id} size="md" avatarUrl={c.avatar_url || null} />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gold-200 flex items-center gap-1">
                        {c.full_name}
                        {c.is_verified_creator && <BadgeCheck className="w-4 h-4 text-gold-400" />}
                      </p>
                      <p className="text-xs text-ink-400">{c.blood_points} Blood Points</p>
                    </div>
                    <button onClick={() => setTipTarget(c.id)} className="btn-gold flex items-center gap-1.5 py-2 text-sm">
                      <Gift className="w-4 h-4" /> Tip
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div>
            <h2 className="text-lg font-serif font-semibold text-gold-300 mb-3">Recent Tips</h2>
            <div className="card overflow-hidden">
              {tips.length === 0 ? (
                <p className="text-sm text-ink-300 text-center py-8">No tips yet.</p>
              ) : (
                tips.map((t) => (
                  <div key={t.id} className="flex items-center gap-3 p-3 border-b border-gold-500/5 last:border-0">
                    <div className="w-10 h-10 rounded-xl bg-gold-500/15 flex items-center justify-center">
                      <Coins className="w-5 h-5 text-gold-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-ink-100"><span className="text-gold-300">{t.sender?.full_name}</span> tipped <span className="text-gold-300">{t.receiver?.full_name}</span></p>
                      {t.message && <p className="text-xs text-ink-300 truncate">"{t.message}"</p>}
                    </div>
                    <span className="text-gold-400 font-semibold text-sm">+{t.amount}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'badges' && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button onClick={() => setShowMint(true)} className="btn-gold flex items-center gap-2">
              <Plus className="w-4 h-4" /> Mint Badge
            </button>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {badges.length === 0 ? (
              <div className="card p-12 text-center col-span-full">
                <Award className="w-12 h-12 text-gold-500/30 mx-auto mb-3" />
                <p className="text-ink-300">No badges minted yet.</p>
              </div>
            ) : (
              badges.map((b) => (
                <div key={b.id} className="card card-hover p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                      b.rarity === 'legendary' ? 'bg-purple-500/20' : b.rarity === 'rare' ? 'bg-blue-500/20' : 'bg-gold-500/20'
                    }`}>
                      {b.rarity === 'legendary' ? <Crown className="w-6 h-6 text-purple-300" /> : b.rarity === 'rare' ? <Star className="w-6 h-6 text-blue-300" /> : <Award className="w-6 h-6 text-gold-300" />}
                    </div>
                    <span className={`chip ${rarityColors[b.rarity]}`}>{b.rarity}</span>
                  </div>
                  <h3 className="font-serif font-semibold text-gold-200">{b.name}</h3>
                  {b.description && <p className="text-sm text-ink-300 mt-1">{b.description}</p>}
                  <div className="flex items-center justify-between mt-4">
                    <span className="text-gold-400 font-semibold">{b.mint_price} pts</span>
                    <span className="text-xs text-ink-400">{formatTime(b.created_at)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tipTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={() => setTipTarget(null)}>
          <div className="card p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-serif font-bold text-gold-300">Send a Tip</h2>
              <button onClick={() => setTipTarget(null)} className="p-1 rounded-lg hover:bg-ink-700"><X className="w-5 h-5 text-ink-300" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label">Amount (Blood Points)</label>
                <div className="flex gap-2">
                  {TIP_AMOUNTS.map((a) => (
                    <button key={a} onClick={() => setTipAmount(a)} className={`flex-1 py-3 rounded-xl font-semibold transition-all ${tipAmount === a ? 'bg-gold-500 text-ink-900' : 'bg-ink-700 text-ink-300'}`}>
                      {a}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label">Message (optional)</label>
                <textarea className="input-field resize-none" rows={2} value={tipMessage} onChange={(e) => setTipMessage(e.target.value)} placeholder="Say something nice..." />
              </div>
              <button onClick={sendTip} disabled={sending} className="btn-gold w-full flex items-center justify-center gap-2 disabled:opacity-50">
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Send {tipAmount} Points
              </button>
            </div>
          </div>
        </div>
      )}

      {showMint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={() => setShowMint(false)}>
          <div className="card p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-serif font-bold text-gold-300">Mint NFT Badge</h2>
              <button onClick={() => setShowMint(false)} className="p-1 rounded-lg hover:bg-ink-700"><X className="w-5 h-5 text-ink-300" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label">Badge Name</label>
                <input className="input-field" value={mintForm.name} onChange={(e) => setMintForm({ ...mintForm, name: e.target.value })} placeholder="Gold Founder" />
              </div>
              <div>
                <label className="label">Description</label>
                <textarea className="input-field resize-none" rows={2} value={mintForm.description} onChange={(e) => setMintForm({ ...mintForm, description: e.target.value })} />
              </div>
              <div>
                <label className="label">Rarity</label>
                <div className="flex gap-2">
                  {(['common', 'rare', 'legendary'] as const).map((r) => (
                    <button key={r} onClick={() => setMintForm({ ...mintForm, rarity: r })} className={`flex-1 py-2 rounded-xl text-xs font-medium capitalize transition-all ${mintForm.rarity === r ? `bg-gradient-to-r ${r === 'legendary' ? 'from-purple-400 to-purple-600' : r === 'rare' ? 'from-blue-400 to-blue-600' : 'from-gold-300 to-gold-500'} text-ink-900` : 'bg-ink-700 text-ink-300'}`}>
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label">Mint Price (Blood Points)</label>
                <input type="number" className="input-field" value={mintForm.mint_price} onChange={(e) => setMintForm({ ...mintForm, mint_price: parseInt(e.target.value) || 0 })} />
              </div>
              <button onClick={mintBadge} disabled={!mintForm.name.trim()} className="btn-gold w-full flex items-center justify-center gap-2 disabled:opacity-50">
                <Sparkles className="w-4 h-4" /> Mint Badge
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
