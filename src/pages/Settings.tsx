import { useEffect, useState } from 'react';
import {
  Bell,
  BarChart3,
  Camera,
  ChevronRight,
  CircleHelp,
  Coins,
  FileText,
  Info,
  LogOut,
  Headphones,
  Save,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trophy,
  Wand2,
  UserCircle,
  X,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { useTheme } from '../lib/theme';
import ProfileEditModal from '../components/ProfileEditModal';
import type { PageId } from '../components/Layout';

type PreferenceKey = 'push_enabled' | 'message_notifications' | 'call_notifications' | 'event_notifications';
type Preferences = Record<PreferenceKey, boolean>;
type Modal = 'help' | 'about' | null;

const defaultPreferences: Preferences = {
  push_enabled: true,
  message_notifications: true,
  call_notifications: true,
  event_notifications: true,
};

const themes = [
  { id: 'dark-gold', label: 'Dark Gold', description: 'The classic BLOODLINE look' },
  { id: 'embossed-gold', label: 'Embossed Gold', description: 'More gold, more presence' },
  { id: 'royal-gold', label: 'Royal Gold', description: 'A warmer premium finish' },
  { id: 'neon', label: 'Neon Night', description: 'A vivid after-dark mood' },
];

function Toggle({ enabled, onChange }: { enabled: boolean; onChange: (value: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={enabled}
      onClick={() => onChange(!enabled)}
      className={`relative h-6 w-11 rounded-full transition-colors ${enabled ? 'bg-gold-500' : 'bg-ink-600'}`}
    >
      <span className={`absolute top-1 h-4 w-4 rounded-full bg-ink-950 transition-transform ${enabled ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );
}

function SettingRow({
  icon: Icon,
  label,
  description,
  onClick,
  trailing,
  danger = false,
}: {
  icon: typeof Bell;
  label: string;
  description?: string;
  onClick?: () => void;
  trailing?: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 border-b border-gold-500/10 px-4 py-4 text-left last:border-b-0 ${danger ? 'text-red-400 hover:bg-red-500/10' : 'text-ink-100 hover:bg-ink-700/50'}`}
    >
      <Icon className={`h-5 w-5 shrink-0 ${danger ? 'text-red-400' : 'text-ink-300'}`} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-ink-400">{description}</span>}
      </span>
      {trailing ?? <ChevronRight className="h-4 w-4 shrink-0 text-ink-500" />}
    </button>
  );
}

const TOOL_LINKS: { label: string; description: string; icon: typeof BarChart3; page: PageId }[] = [
  { label: 'Professional dashboard', description: 'See your insights, views, and follower growth', icon: BarChart3, page: 'dashboard' },
  { label: 'Leaderboard', description: 'See who is making an impact in BLOODLINE', icon: Trophy, page: 'leaderboard' },
  { label: 'Creator Economy', description: 'Manage tips, badges, and creator tools', icon: Coins, page: 'creator' },
  { label: 'Integrations', description: 'Connect your favorite platforms', icon: Headphones, page: 'integrations' },
  { label: 'Analytics', description: 'Explore your community activity', icon: BarChart3, page: 'analytics' },
  { label: 'AI Studio', description: 'Create with smart captions and avatars', icon: Wand2, page: 'aistudio' },
  { label: 'AI Assistant', description: 'Get help, ideas, and answers', icon: Sparkles, page: 'assistant' },
];

export default function Settings({ onNavigate }: { onNavigate: (page: PageId) => void }) {
  const { profile, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const [preferences, setPreferences] = useState<Preferences>(defaultPreferences);
  const [autoSave, setAutoSave] = useState(false);
  const [widgets, setWidgets] = useState(true);
  const [showContentPreferences, setShowContentPreferences] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const [modal, setModal] = useState<Modal>(null);

  useEffect(() => {
    if (!profile) return;
    let active = true;
    const loadPreferences = async () => {
      const [{ data }, savedAutoSave, savedWidgets] = await Promise.all([
        supabase.from('notification_preferences').select('push_enabled, message_notifications, call_notifications, event_notifications').eq('user_id', profile.id).maybeSingle(),
        Promise.resolve(localStorage.getItem('bloodline-auto-save') === 'true'),
        Promise.resolve(localStorage.getItem('bloodline-widgets') !== 'false'),
      ]);
      if (!active) return;
      if (data) setPreferences({ ...defaultPreferences, ...data });
      setAutoSave(savedAutoSave);
      setWidgets(savedWidgets);
    };
    loadPreferences();
    return () => {
      active = false;
    };
  }, [profile]);

  const updatePreference = async (key: PreferenceKey, value: boolean) => {
    const next = { ...preferences, [key]: value };
    setPreferences(next);
    if (!profile) return;
    await supabase.from('notification_preferences').upsert({ user_id: profile.id, ...next });
  };

  const updateAutoSave = (value: boolean) => {
    setAutoSave(value);
    localStorage.setItem('bloodline-auto-save', String(value));
  };

  const updateWidgets = (value: boolean) => {
    setWidgets(value);
    localStorage.setItem('bloodline-widgets', String(value));
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <div className="flex items-center gap-3">
          <Settings2 className="h-7 w-7 text-gold-400" />
          <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">Settings</h1>
        </div>
        <p className="mt-2 text-sm text-ink-400">Make BLOODLINE feel like yours.</p>
      </div>

      <section className="card overflow-hidden">
        <div className="border-b border-gold-500/10 px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-500/60">Your experience</p>
        </div>
        <SettingRow
          icon={Camera}
          label="Widgets"
          description="Show quick actions and shortcuts around the app"
          trailing={<Toggle enabled={widgets} onChange={updateWidgets} />}
        />
        <SettingRow
          icon={Bell}
          label="Notifications"
          description={showNotifications ? 'Choose what BLOODLINE can notify you about' : 'Friend requests, messages, calls, and events'}
          onClick={() => setShowNotifications((open) => !open)}
          trailing={<ChevronRight className={`h-4 w-4 shrink-0 text-ink-500 transition-transform ${showNotifications ? 'rotate-90' : ''}`} />}
        />
        {showNotifications && (
          <div className="space-y-3 border-b border-gold-500/10 bg-ink-900/40 px-4 py-4">
            {([
              ['push_enabled', 'Push notifications'],
              ['message_notifications', 'Messages'],
              ['call_notifications', 'Calls'],
              ['event_notifications', 'Events'],
            ] as [PreferenceKey, string][]).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between gap-4 pl-8">
                <span className="text-sm text-ink-200">{label}</span>
                <Toggle enabled={preferences[key]} onChange={(value) => updatePreference(key, value)} />
              </div>
            ))}
          </div>
        )}
        <SettingRow
          icon={Save}
          label="Save to photos"
          description="Automatically save media you capture to your device"
          trailing={<Toggle enabled={autoSave} onChange={updateAutoSave} />}
        />
        <SettingRow
          icon={UserCircle}
          label="Account"
          description={profile?.username ? `@${profile.username}` : 'Manage your profile details'}
          onClick={() => setShowAccount((open) => !open)}
          trailing={<ChevronRight className={`h-4 w-4 shrink-0 text-ink-500 transition-transform ${showAccount ? 'rotate-90' : ''}`} />}
        />
        <SettingRow
          icon={FileText}
          label="Content preferences"
          description="Choose how your feed feels"
          onClick={() => setShowContentPreferences((open) => !open)}
          trailing={<ChevronRight className={`h-4 w-4 shrink-0 text-ink-500 transition-transform ${showContentPreferences ? 'rotate-90' : ''}`} />}
        />
        {showContentPreferences && (
          <div className="border-b border-gold-500/10 bg-ink-900/40 px-4 py-4">
            <p className="mb-3 text-xs text-ink-400">Choose a visual mood for BLOODLINE.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {themes.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setTheme(option.id)}
                  className={`rounded-xl border p-3 text-left transition-colors ${theme === option.id ? 'border-gold-400 bg-gold-500/10' : 'border-gold-500/10 bg-ink-800/50 hover:border-gold-500/30'}`}
                >
                  <span className="block text-sm font-semibold text-gold-200">{option.label}</span>
                  <span className="mt-1 block text-xs text-ink-400">{option.description}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-gold-500/10 px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-500/60">Your tools</p>
        </div>
        {TOOL_LINKS.map((tool) => (
          <SettingRow
            key={tool.page}
            icon={tool.icon}
            label={tool.label}
            description={tool.description}
            onClick={() => onNavigate(tool.page)}
          />
        ))}
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-gold-500/10 px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-500/60">Support</p>
        </div>
        <SettingRow icon={CircleHelp} label="Help" description="Get answers about using BLOODLINE" onClick={() => setModal('help')} />
        <SettingRow icon={Info} label="About" description="BLOODLINE · mybloodline.app" onClick={() => setModal('about')} />
        <SettingRow icon={LogOut} label="Log out" onClick={signOut} danger />
      </section>

      <div className="flex items-center justify-center gap-2 pb-6 text-xs text-ink-500">
        <ShieldCheck className="h-3.5 w-3.5" /> Your privacy and safety matter.
      </div>

      {showAccount && <ProfileEditModal onClose={() => setShowAccount(false)} />}

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setModal(null)}>
          <div className="card w-full max-w-md p-6" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-500/60">BLOODLINE</p>
                <h2 className="mt-1 text-xl font-serif font-bold text-gold-300">{modal === 'help' ? 'How can we help?' : 'About BLOODLINE'}</h2>
              </div>
              <button type="button" onClick={() => setModal(null)} className="rounded-lg p-1 hover:bg-ink-700"><X className="h-5 w-5 text-ink-300" /></button>
            </div>
            {modal === 'help' ? (
              <div className="mt-5 space-y-3 text-sm text-ink-200">
                <p><span className="font-semibold text-gold-200">Friend requests:</span> Search for a member, then tap Add friend. Accept requests from the notification bell.</p>
                <p><span className="font-semibold text-gold-200">Calls:</span> Audio and video calls unlock after both people accept the connection.</p>
                <p><span className="font-semibold text-gold-200">Account:</span> Open Account in Settings to update your profile.</p>
              </div>
            ) : (
              <div className="mt-5 space-y-3 text-sm text-ink-200">
                <p>BLOODLINE is your private social space for meaningful connections, live conversations, and creative expression.</p>
                <p className="text-ink-400">mybloodline.app</p>
                <p className="text-xs text-ink-500">Version 1.0 · Built for the BLOODLINE community</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
