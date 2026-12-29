import { useEffect, useState } from 'react';
import { Check, Clock3, Loader2, MessageSquare, Search, UserPlus, Users as UsersIcon } from 'lucide-react';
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
  const [results, setResults] = useState<Member[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [search, setSearch] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!profile) return;
    supabase
      .from('friend_requests')
      .select('id, sender_id, receiver_id, status')
      .or(`sender_id.eq.${profile.id},receiver_id.eq.${profile.id}`)
      .then(({ data }) => {
        setFriendRequests((data ?? []) as FriendRequest[]);
        setLoadingRequests(false);
      });
  }, [profile]);

  const runSearch = async () => {
    const term = search.trim();
    if (!term) {
      setSubmittedSearch('');
      setResults([]);
      return;
    }
    setLoading(true);
    setError('');
    const [byName, byUsername] = await Promise.all([
      supabase.from('profiles').select('id, full_name, username, avatar_url, bio, blood_points').ilike('full_name', `%${term}%`).limit(30),
      supabase.from('profiles').select('id, full_name, username, avatar_url, bio, blood_points').ilike('username', `%${term}%`).limit(30),
    ]);
    if (byName.error || byUsername.error) {
      setError('Could not search members right now. Please try again.');
      setResults([]);
    } else {
      const unique = new Map<string, Member>();
      [...(byName.data ?? []), ...(byUsername.data ?? [])].forEach((member) => {
        if (member.id !== profile?.id) unique.set(member.id, member as Member);
      });
      setResults([...unique.values()]);
      setSubmittedSearch(term);
    }
    setLoading(false);
  };

  const getRequest = (userId: string) => friendRequests.find((request) =>
    request.sender_id === userId || request.receiver_id === userId
  );

  const sendRequest = async (userId: string) => {
    setBusyUserId(userId);
    setError('');
    const { data, error: requestError } = await supabase.rpc('send_friend_request', { p_receiver_id: userId });
    if (requestError || !data) {
      setError(requestError?.message?.includes('already connected') ? 'You are already connected.' : 'Could not send the friend request. Please try again.');
    } else if (profile) {
      setFriendRequests((current) => [
        ...current.filter((request) => request.sender_id !== userId && request.receiver_id !== userId),
        { id: data as string, sender_id: profile.id, receiver_id: userId, status: 'pending' },
      ]);
    }
    setBusyUserId(null);
  };

  const renderAction = (member: Member) => {
    const request = getRequest(member.id);
    if (loadingRequests || busyUserId === member.id) {
      return <button disabled className="btn-ghost w-full mt-3 flex items-center justify-center gap-2 opacity-60"><Loader2 className="w-4 h-4 animate-spin" /> Checking</button>;
    }
    if (request?.status === 'accepted') {
      return <button onClick={() => onNavigate?.('messaging')} className="btn-ghost w-full mt-3 flex items-center justify-center gap-2"><MessageSquare className="w-4 h-4" /> Message</button>;
    }
    if (request?.status === 'pending' && request.sender_id === profile?.id) {
      return <button disabled className="btn-ghost w-full mt-3 flex items-center justify-center gap-2 text-ink-400"><Clock3 className="w-4 h-4" /> Request sent</button>;
    }
    if (request?.status === 'pending') {
      return <button disabled className="btn-ghost w-full mt-3 flex items-center justify-center gap-2 text-gold-400"><Clock3 className="w-4 h-4" /> Check notifications</button>;
    }
    return <button onClick={() => sendRequest(member.id)} className="btn-gold w-full mt-3 flex items-center justify-center gap-2"><UserPlus className="w-4 h-4" /> Add friend</button>;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <UsersIcon className="w-7 h-7 text-gold-400" />
        <div>
          <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">Members</h1>
          <p className="text-sm text-ink-400 mt-1">Search for people before connecting.</p>
        </div>
      </div>

      <form onSubmit={(event) => { event.preventDefault(); runSearch(); }} className="flex gap-2 max-w-xl">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-500" />
          <input
            className="input-field pl-10"
            placeholder="Search by name or username..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <button type="submit" disabled={loading} className="btn-gold px-4 flex items-center gap-2 disabled:opacity-50">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          Search
        </button>
      </form>

      {error && <p className="text-sm text-red-400">{error}</p>}

      {!submittedSearch ? (
        <div className="card p-10 text-center max-w-xl">
          <Search className="w-8 h-8 text-gold-400 mx-auto mb-3" />
          <p className="font-serif text-lg text-gold-200">Find your people</p>
          <p className="text-sm text-ink-400 mt-1">Search above to see matching members and send a friend request.</p>
        </div>
      ) : results.length === 0 ? (
        <div className="card p-10 text-center max-w-xl">
          <p className="font-serif text-lg text-gold-200">No members found</p>
          <p className="text-sm text-ink-400 mt-1">Try another name or username.</p>
        </div>
      ) : (
        <div>
          <div className="flex items-center gap-2 mb-3 text-sm text-ink-300">
            <Check className="w-4 h-4 text-gold-400" /> Results for “{submittedSearch}”
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {results.map((member) => (
              <div key={member.id} className="card card-hover p-5">
                <div className="flex items-start gap-3">
                  <Avatar name={member.full_name} id={member.id} size="lg" showStatus isOnline={!!onlineUsers[member.id]} avatarUrl={member.avatar_url} />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gold-200 truncate">{member.full_name}</p>
                    {member.username && <p className="text-xs text-ink-400 truncate">@{member.username}</p>}
                    <p className="text-xs text-gold-500 mt-1">{member.blood_points ?? 0} Blood Points</p>
                  </div>
                </div>
                {member.bio && <p className="text-sm text-ink-300 mt-3 line-clamp-2">{member.bio}</p>}
                {renderAction(member)}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
