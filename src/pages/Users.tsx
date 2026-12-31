import { useEffect, useMemo, useState } from 'react';
import { Check, Clock3, Loader2, MessageSquare, Search, Sparkles, UserPlus, Users as UsersIcon } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { usePresence } from '../lib/usePresence';
import Avatar from '../components/Avatar';

type Member = {
  id: string;
  full_name: string;
  username: string | null;
  avatar_url: string | null;
  bio: string | null;
  blood_points: number;
};

type FriendRequest = {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: 'pending' | 'accepted' | 'declined';
};

type UsersProps = {
  onNavigate?: (page: 'messaging') => void;
};

export default function Users({ onNavigate }: UsersProps) {
  const { profile } = useAuth();
  const { onlineUsers } = usePresence();
  const [members, setMembers] = useState<Member[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [search, setSearch] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadFriends = async () => {
    if (!profile) return;
    setLoading(true);
    const [{ data: requestData }, { data: profileData }] = await Promise.all([
      supabase.from('friend_requests').select('id, sender_id, receiver_id, status').or(`sender_id.eq.${profile.id},receiver_id.eq.${profile.id}`),
      supabase.from('profiles').select('id, full_name, username, avatar_url, bio, blood_points').neq('id', profile.id).limit(100),
    ]);
    setFriendRequests((requestData ?? []) as FriendRequest[]);
    setMembers((profileData ?? []) as Member[]);
    setLoading(false);
  };

  useEffect(() => {
    loadFriends();
  }, [profile?.id]);

  const getRequest = (userId: string) => friendRequests.find((request) => request.sender_id === userId || request.receiver_id === userId);
  const mutualFriends = useMemo(() => members.filter((member) => getRequest(member.id)?.status === 'accepted'), [members, friendRequests]);
  const incomingRequests = useMemo(() => members.filter((member) => {
    const request = getRequest(member.id);
    return request?.status === 'pending' && request.receiver_id === profile?.id;
  }), [members, friendRequests, profile?.id]);
  const outgoingRequests = useMemo(() => members.filter((member) => {
    const request = getRequest(member.id);
    return request?.status === 'pending' && request.sender_id === profile?.id;
  }), [members, friendRequests, profile?.id]);
  const discoveredFriends = useMemo(() => members.filter((member) => !getRequest(member.id)), [members, friendRequests]);

  const runSearch = async () => {
    const term = search.trim();
    if (!term) {
      setSubmittedSearch('');
      return;
    }
    setSearching(true);
    setError('');
    const [byName, byUsername] = await Promise.all([
      supabase.from('profiles').select('id, full_name, username, avatar_url, bio, blood_points').ilike('full_name', `%${term}%`).neq('id', profile?.id ?? '').limit(30),
      supabase.from('profiles').select('id, full_name, username, avatar_url, bio, blood_points').ilike('username', `%${term}%`).neq('id', profile?.id ?? '').limit(30),
    ]);
    if (byName.error || byUsername.error) {
      setError('Could not search friends right now. Please try again.');
    } else {
      const unique = new Map<string, Member>();
      [...(byName.data ?? []), ...(byUsername.data ?? [])].forEach((member) => unique.set(member.id, member as Member));
      setMembers([...unique.values()]);
      setSubmittedSearch(term);
    }
    setSearching(false);
  };

  const sendRequest = async (userId: string) => {
    setBusyUserId(userId);
    setError('');
    const { data, error: requestError } = await supabase.rpc('send_friend_request', { p_receiver_id: userId });
    if (requestError || !data || !profile) {
      setError('Could not send the friend request right now.');
    } else {
      setFriendRequests((current) => [...current.filter((request) => request.sender_id !== userId && request.receiver_id !== userId), { id: data as string, sender_id: profile.id, receiver_id: userId, status: 'pending' }]);
    }
    setBusyUserId(null);
  };

  const acceptRequest = async (userId: string) => {
    const request = getRequest(userId);
    if (!request) return;
    setBusyUserId(userId);
    const { error: updateError } = await supabase.from('friend_requests').update({ status: 'accepted' }).eq('id', request.id);
    if (updateError) setError('Could not accept the request right now.');
    else setFriendRequests((current) => current.map((item) => item.id === request.id ? { ...item, status: 'accepted' } : item));
    setBusyUserId(null);
  };

  const renderAction = (member: Member) => {
    const request = getRequest(member.id);
    if (busyUserId === member.id) return <button disabled className="btn-ghost mt-3 flex w-full items-center justify-center gap-2 opacity-60"><Loader2 className="h-4 w-4 animate-spin" /> Updating</button>;
    if (request?.status === 'accepted') return <button onClick={() => onNavigate?.('messaging')} className="btn-ghost mt-3 flex w-full items-center justify-center gap-2"><MessageSquare className="h-4 w-4" /> Message</button>;
    if (request?.status === 'pending' && request.receiver_id === profile?.id) return <button onClick={() => acceptRequest(member.id)} className="btn-gold mt-3 flex w-full items-center justify-center gap-2"><Check className="h-4 w-4" /> Accept friend</button>;
    if (request?.status === 'pending') return <button disabled className="btn-ghost mt-3 flex w-full items-center justify-center gap-2 text-ink-400"><Clock3 className="h-4 w-4" /> Request sent</button>;
    return <button onClick={() => sendRequest(member.id)} className="btn-gold mt-3 flex w-full items-center justify-center gap-2"><UserPlus className="h-4 w-4" /> Add friend</button>;
  };

  const renderMember = (member: Member) => (
    <div key={member.id} className="card card-hover p-5">
      <div className="flex items-start gap-3">
        <Avatar name={member.full_name} id={member.id} size="lg" showStatus isOnline={!!onlineUsers[member.id]} avatarUrl={member.avatar_url} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-gold-200">{member.full_name}</p>
          {member.username && <p className="truncate text-xs text-ink-400">@{member.username}</p>}
          <p className="mt-1 text-xs text-gold-500">{member.blood_points ?? 0} Blood Points</p>
        </div>
      </div>
      {member.bio && <p className="mt-3 line-clamp-2 text-sm text-ink-300">{member.bio}</p>}
      {renderAction(member)}
    </div>
  );

  const visibleSearch = submittedSearch ? members : [];

  return (
    <div className="space-y-8 pb-20 lg:pb-0">
      <div className="flex items-center gap-3">
        <UsersIcon className="h-7 w-7 text-gold-400" />
        <div><h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">Friends</h1><p className="mt-1 text-sm text-ink-400">Your connections, requests, and people worth meeting.</p></div>
      </div>

      <form onSubmit={(event) => { event.preventDefault(); runSearch(); }} className="flex max-w-xl gap-2">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" /><input className="input-field pl-10" placeholder="Find by name or username..." value={search} onChange={(event) => setSearch(event.target.value)} /></div>
        <button type="submit" disabled={searching} className="btn-gold flex items-center gap-2 px-4 disabled:opacity-50">{searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Find</button>
      </form>
      {error && <p className="text-sm text-red-400">{error}</p>}

      {submittedSearch && <section><SectionTitle icon={<Search className="h-4 w-4" />} title={`Results for “${submittedSearch}”`} /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{visibleSearch.length ? visibleSearch.map(renderMember) : <EmptyState text="No people found for that search." />}</div></section>}
      <section><SectionTitle icon={<Check className="h-4 w-4" />} title="Your friends" /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{mutualFriends.length ? mutualFriends.map(renderMember) : <EmptyState text="Friends who accept each other will appear here." />}</div></section>
      <section><SectionTitle icon={<Clock3 className="h-4 w-4" />} title="Friend requests" /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{incomingRequests.length ? incomingRequests.map(renderMember) : outgoingRequests.length ? outgoingRequests.map(renderMember) : <EmptyState text="No pending friend requests." />}</div></section>
      <section><SectionTitle icon={<Sparkles className="h-4 w-4" />} title="Find friends" /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{loading ? <div className="col-span-full flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-gold-400" /></div> : discoveredFriends.slice(0, 9).map(renderMember)}</div></section>
    </div>
  );
}

function SectionTitle({ icon, title }: { icon: React.ReactNode; title: string }) {
  return <div className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-gold-300">{icon}{title}</div>;
}

function EmptyState({ text }: { text: string }) {
  return <div className="card col-span-full p-8 text-center text-sm text-ink-400">{text}</div>;
}
