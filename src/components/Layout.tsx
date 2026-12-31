import { type ReactNode, useState } from 'react';
import {
  Droplet, Flame, MessageSquare, PlayCircle, Users, UsersRound,
  Shield, LogOut, Menu, X, UserCog, Camera, CalendarDays,
  Radio, Ghost, Settings2, UserCircle,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { usePresence } from '../lib/usePresence';
import { useTheme } from '../lib/theme';
import { supabase } from '../lib/supabase';
import Avatar from './Avatar';
import ProfileEditModal from './ProfileEditModal';
import NotificationsMenu from './NotificationsMenu';

export type PageId =
  | 'dashboard' | 'bloody' | 'messaging' | 'posts' | 'camera' | 'users'
  | 'groups' | 'events' | 'leaderboard' | 'analytics' | 'assistant' | 'settings'
  | 'voicerooms' | 'creator' | 'integrations' | 'aistudio' | 'admin';

const NAV_SECTIONS: { label: string; items: { id: PageId; label: string; icon: typeof Settings2 }[] }[] = [
  {
    label: 'Main',
    items: [
      { id: 'bloody', label: 'Bloody', icon: Flame },
      { id: 'messaging', label: 'Messaging', icon: MessageSquare },
      { id: 'voicerooms', label: 'Voice Rooms', icon: Radio },
      { id: 'posts', label: 'Story', icon: PlayCircle },
      { id: 'camera', label: 'Camera', icon: Camera },
    ],
  },
  {
    label: 'Community',
    items: [
      { id: 'users', label: 'Friends', icon: Users },
      { id: 'groups', label: 'Groups', icon: UsersRound },
      { id: 'events', label: 'Events', icon: CalendarDays },
    ],
  },
  {
    label: 'App',
    items: [
      { id: 'settings', label: 'Settings', icon: Settings2 },
    ],
  },
];

export default function Layout({
  current,
  onNavigate,
  children,
  hideMobileDock = false,
}: {
  current: PageId;
  onNavigate: (page: PageId) => void;
  children: ReactNode;
  hideMobileDock?: boolean;
}) {
  const { profile, signOut, refreshProfile } = useAuth();
  const { onlineUsers } = usePresence();
  const { ghostMode, setGhostMode } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showProfileEdit, setShowProfileEdit] = useState(false);

  const isAdmin = profile?.role === 'admin';
  const allSections = [...NAV_SECTIONS];
  if (isAdmin) {
    allSections.push({
      label: 'Admin',
      items: [{ id: 'admin', label: 'Admin Panel', icon: Shield }],
    });
  }

  const toggleGhostMode = async () => {
    const next = !ghostMode;
    setGhostMode(next);
    if (profile) {
      await supabase.from('profiles').update({ ghost_mode: next }).eq('id', profile.id).then(() => refreshProfile());
    }
  };

  const Sidebar = (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-3 px-6 py-6">
        <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-gold-300 to-gold-500 shadow-gold-sm">
          <Droplet className="w-5 h-5 text-ink-900" fill="currentColor" />
        </div>
        <div>
          <h1 className="text-lg font-serif font-bold text-gold-300 tracking-wide leading-none embossed-text">BLOODLINE</h1>
          <p className="text-[10px] text-gold-500/60 tracking-[0.2em] uppercase mt-0.5">Social Platform</p>
        </div>
      </div>

      <nav className="flex-1 px-3 space-y-4 overflow-y-auto scrollbar-thin">
        {allSections.map((section) => (
          <div key={section.label}>
            <p className="text-[10px] font-medium text-gold-500/40 uppercase tracking-[0.15em] px-4 mb-1">{section.label}</p>
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = current === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => { onNavigate(item.id); setMobileOpen(false); }}
                    className={`nav-item w-full ${active ? 'nav-item-active' : ''}`}
                  >
                    <Icon className={`w-5 h-5 ${active ? 'text-gold-400' : ''}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="px-3 py-2 border-t border-gold-500/10">
        <button onClick={toggleGhostMode} className={`nav-item w-full ${ghostMode ? 'text-gold-400' : ''}`}>
          <Ghost className={`w-5 h-5 ${ghostMode ? 'text-gold-400' : ''}`} />
          <span>Ghost Mode {ghostMode ? 'On' : 'Off'}</span>
          <span className={`ml-auto w-9 h-5 rounded-full transition-colors flex items-center ${ghostMode ? 'bg-gold-500' : 'bg-ink-600'}`}>
            <span className={`w-4 h-4 rounded-full bg-ink-900 transition-transform ${ghostMode ? 'translate-x-4' : 'translate-x-0.5'}`} />
          </span>
        </button>
      </div>

      <div className="px-3 py-4 border-t border-gold-500/10">
        <div className="flex items-center gap-3 px-3 py-2">
          {profile && (
            <Avatar
              name={ghostMode ? 'Anonymous' : profile.full_name}
              id={profile.id}
              size="sm"
              showStatus
              isOnline={!!onlineUsers[profile.id]}
              avatarUrl={ghostMode ? null : (profile.avatar_url || null)}
            />
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gold-200 truncate">{ghostMode ? 'Anonymous' : profile?.full_name}</p>
            <p className="text-xs text-ink-300 truncate">{ghostMode ? 'Ghost mode active' : (profile?.username ? `@${profile.username}` : profile?.email)}</p>
          </div>
        </div>
        <button onClick={() => setShowProfileEdit(true)} className="nav-item w-full mt-1">
          <UserCog className="w-5 h-5" />
          <span>Edit Profile</span>
        </button>
        <button onClick={() => signOut()} className="nav-item w-full mt-1 text-red-400/70 hover:text-red-400 hover:bg-red-500/10">
          <LogOut className="w-5 h-5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex">
      <aside className="hidden lg:flex w-64 shrink-0 bg-ink-800/90 backdrop-blur-md border-r border-gold-500/10 fixed inset-y-0 left-0 z-30">
        {Sidebar}
      </aside>

      {mobileOpen && (
        <>
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden" onClick={() => setMobileOpen(false)} />
          <aside className="fixed inset-y-0 left-0 w-64 bg-ink-800 border-r border-gold-500/10 z-50 lg:hidden animate-slide-in-right">
            {Sidebar}
          </aside>
        </>
      )}

      <div className="flex-1 lg:ml-64 min-w-0 relative">
        <div className="fixed top-3 right-4 lg:top-4 lg:right-8 z-40">
          <NotificationsMenu />
        </div>
        <header className="lg:hidden sticky top-0 z-20 bg-ink-800/80 backdrop-blur-md border-b border-gold-500/10 px-4 py-3 flex items-center justify-between">
          <button onClick={() => setMobileOpen(true)} className="p-2 rounded-lg hover:bg-ink-700">
            <Menu className="w-5 h-5 text-gold-400" />
          </button>
          <div className="flex items-center gap-2">
            <Droplet className="w-5 h-5 text-gold-400" fill="currentColor" />
            <span className="font-serif font-bold text-gold-300 tracking-wide embossed-text">BLOODLINE</span>
          </div>
          <button onClick={() => setShowProfileEdit(true)} className="p-1.5 rounded-lg hover:bg-ink-700">
            <UserCog className="w-5 h-5 text-gold-400" />
          </button>
        </header>

        <main className="p-4 lg:p-8 max-w-7xl mx-auto animate-fade-in">{children}</main>
      </div>

      {mobileOpen && (
        <button onClick={() => setMobileOpen(false)} className="fixed top-4 right-4 z-50 p-2 rounded-lg bg-ink-700 shadow-gold lg:hidden">
          <X className="w-5 h-5 text-gold-400" />
        </button>
      )}

      {!hideMobileDock && (
        <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-gold-500/15 bg-ink-900/95 px-3 py-2.5 backdrop-blur-xl lg:hidden">
          <MobileDockButton active={current === 'camera'} label="Camera" onClick={() => onNavigate('camera')}><Camera className="h-5 w-5" /></MobileDockButton>
          <MobileDockButton active={current === 'posts'} label="Story" onClick={() => onNavigate('posts')}><PlayCircle className="h-5 w-5" /></MobileDockButton>
          <MobileDockButton active={current === 'bloody'} label="Bloody" onClick={() => onNavigate('bloody')}><Flame className="h-5 w-5" /></MobileDockButton>
          <MobileDockButton active={current === 'messaging'} label="Messages" onClick={() => onNavigate('messaging')}><MessageSquare className="h-5 w-5" /></MobileDockButton>
          <MobileDockButton active={current === 'settings'} label="Profile" onClick={() => onNavigate('settings')}><UserCircle className="h-5 w-5" /></MobileDockButton>
        </nav>
      )}
      {showProfileEdit && <ProfileEditModal onClose={() => setShowProfileEdit(false)} />}
    </div>
  );
}

function MobileDockButton({ active, label, onClick, children }: { active: boolean; label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-1 py-1 text-[10px] transition-colors ${active ? 'text-gold-300' : 'text-ink-400 hover:text-gold-200'}`}>
      <span className={`flex h-8 w-10 items-center justify-center rounded-xl ${active ? 'bg-gold-500/15' : ''}`}>{children}</span>
      <span>{label}</span>
    </button>
  );
}
