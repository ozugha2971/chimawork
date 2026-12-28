import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export type MoodTheme = 'dark-gold' | 'neon' | 'embossed-gold' | 'royal-gold';

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  bio: string | null;
  avatar_url: string | null;
  role: 'member' | 'admin';
  created_at: string;
  username: string | null;
  ghost_mode: boolean;
  theme_preference: MoodTheme;
  unlocked_themes: string[];
  blood_points: number;
  is_verified_creator: boolean;
};

export type Post = {
  id: string;
  author_id: string;
  content: string | null;
  image_url: string | null;
  video_url: string | null;
  created_at: string;
  author?: Pick<Profile, 'full_name' | 'avatar_url' | 'username'>;
  like_count?: number;
  liked_by_me?: boolean;
};

export type Conversation = {
  id: string;
  is_group: boolean;
  name: string | null;
  created_at: string;
};

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string | null;
  media_url: string | null;
  media_type: string | null;
  created_at: string;
  read: boolean;
  sender?: Pick<Profile, 'full_name' | 'avatar_url'>;
};

export type Group = {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  member_count?: number;
};

export type Event = {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  location: string | null;
  created_at: string;
  rsvp_count?: number;
};

export type VoiceRoom = {
  id: string;
  name: string;
  description: string | null;
  host_id: string;
  is_live: boolean;
  topic: string | null;
  filter_theme: string | null;
  created_at: string;
  participant_count?: number;
};

export type Tip = {
  id: string;
  sender_id: string;
  receiver_id: string;
  amount: number;
  message: string | null;
  created_at: string;
};

export type NftBadge = {
  id: string;
  creator_id: string;
  name: string;
  description: string | null;
  rarity: 'common' | 'rare' | 'legendary';
  image_url: string | null;
  mint_price: number;
  created_at: string;
};

export type UserIntegration = {
  id: string;
  user_id: string;
  platform: 'spotify' | 'youtube' | 'twitch';
  connected: boolean;
  display_name: string | null;
  metadata: Record<string, unknown> | null;
};

export type AiAvatar = {
  id: string;
  user_id: string;
  prompt: string;
  result_url: string;
  created_at: string;
};
