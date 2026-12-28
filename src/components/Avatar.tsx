import { getInitials } from '../lib/utils';

type Props = {
  name: string;
  id: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showStatus?: boolean;
  isOnline?: boolean;
  avatarUrl?: string | null;
};

const sizeMap = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-lg',
  xl: 'w-20 h-20 text-2xl',
};

const dotSize = {
  xs: 'w-1.5 h-1.5',
  sm: 'w-2 h-2',
  md: 'w-2.5 h-2.5',
  lg: 'w-3 h-3',
  xl: 'w-4 h-4',
};

export default function Avatar({ name, id, size = 'md', showStatus, isOnline, avatarUrl }: Props) {
  const hash = id.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const hue = hash % 360;

  return (
    <div className="relative shrink-0">
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={name}
          className={`${sizeMap[size]} rounded-full object-cover border border-gold-500/20`}
        />
      ) : (
        <div
          className={`${sizeMap[size]} rounded-full flex items-center justify-center font-semibold text-white border border-gold-500/20`}
          style={{ background: `linear-gradient(135deg, hsl(${hue}, 40%, 25%), hsl(${(hue + 30) % 360}, 50%, 15%))` }}
        >
          {getInitials(name || '?')}
        </div>
      )}
      {showStatus && (
        <span
          className={`absolute bottom-0 right-0 ${dotSize[size]} rounded-full border-2 border-ink-800 ${
            isOnline ? 'bg-emerald-400' : 'bg-ink-500'
          }`}
        />
      )}
    </div>
  );
}
