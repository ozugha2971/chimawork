import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Camera,
  ChevronDown,
  Download,
  Eye,
  MessageCircle,
  Play,
  Share2,
  Triangle,
  X,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import Avatar from '../components/Avatar';

type RangeKey = '7d' | '28d' | '90d' | 'lifetime';

const RANGES: { key: RangeKey; label: string }[] = [
  { key: '7d', label: '7 Days' },
  { key: '28d', label: '28 Days' },
  { key: '90d', label: '90 Days' },
  { key: 'lifetime', label: 'Lifetime' },
];

const TREND_METRICS = [
  { key: 'views', label: 'Total Views' },
  { key: 'viewers', label: 'Unique Viewers' },
  { key: 'engagement', label: 'Engagement Rate' },
] as const;
type TrendMetricKey = (typeof TREND_METRICS)[number]['key'];

type AudienceRow = { label: string; pct: number };

type ContentItem = {
  id: string;
  title: string;
  thumb: string;
  views: number;
  screenshots: number;
  shares: number;
  replies: number;
  completion: number;
};

type Kpi = { label: string; value: string; change: number };

type Insights = {
  kpis: Kpi[];
  trend: { label: string; views: number; viewers: number; engagement: number }[];
  content: ContentItem[];
  audience: { age: AudienceRow[]; gender: AudienceRow[]; locations: AudienceRow[] };
};

const THUMBS = [
  'https://images.pexels.com/photos/12309910/pexels-photo-12309910.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  'https://images.pexels.com/photos/2859375/pexels-photo-2859375.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  'https://images.pexels.com/photos/27045939/pexels-photo-27045939.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  'https://images.pexels.com/photos/7676503/pexels-photo-7676503.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  'https://images.pexels.com/photos/19809060/pexels-photo-19809060.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  'https://images.pexels.com/photos/2851880/pexels-photo-2851880.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
];

const CONTENT_TITLES = [
  'Golden hour fit check',
  'Studio session BTS',
  'Q&A: my story',
  'Street style run',
  'Behind the crown',
  'Day in the life',
];

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function fmtCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return `${Math.round(n)}`;
}

function fmtViewTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}m ${s}s`;
}

function normalizeRows(rows: [string, number][], rand: () => number): AudienceRow[] {
  const jittered = rows.map(([label, weight]) => ({ label, weight: weight * (0.85 + rand() * 0.3) }));
  const total = jittered.reduce((sum, row) => sum + row.weight, 0);
  return jittered.map((row) => ({ label: row.label, pct: Math.max(1, Math.round((row.weight / total) * 100)) }));
}

function buildInsights(range: RangeKey): Insights {
  const rand = mulberry32(hashSeed(`bloodline-insights-${range}`));
  const r = (min: number, max: number) => min + rand() * (max - min);

  const totalViewsByRange: Record<RangeKey, number> = {
    '7d': 142_800,
    '28d': 581_400,
    '90d': 1_840_000,
    lifetime: 5_230_000,
  };

  const pointsByRange: Record<RangeKey, number> = { '7d': 7, '28d': 28, '90d': 13, lifetime: 12 };
  const count = pointsByRange[range];
  const now = new Date();

  const trend: Insights['trend'] = [];
  for (let i = 0; i < count; i += 1) {
    let label: string;
    if (range === '7d') {
      const d = new Date(now.getTime() - (count - 1 - i) * 86_400_000);
      label = d.toLocaleDateString('en-US', { weekday: 'short' });
    } else if (range === '28d') {
      const d = new Date(now.getTime() - (count - 1 - i) * 86_400_000);
      label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } else if (range === '90d') {
      const d = new Date(now.getTime() - (count - 1 - i) * 7 * 86_400_000);
      label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } else {
      const d = new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1);
      label = d.toLocaleDateString('en-US', { month: 'short' });
    }
    const views = (totalViewsByRange[range] / count) * r(0.72, 1.28);
    trend.push({
      label,
      views: Math.round(views),
      viewers: Math.round(views * r(0.55, 0.7)),
      engagement: +r(4.2, 9.1).toFixed(1),
    });
  }

  const change = () => +((rand() < 0.25 ? -r(2, 9) : r(4, 22.5))).toFixed(1);

  const viewTimeByRange: Record<RangeKey, number> = { '7d': 268, '28d': 291, '90d': 312, lifetime: 348 };
  const followersByRange: Record<RangeKey, number> = {
    '7d': 1_240,
    '28d': 4_830,
    '90d': 14_200,
    lifetime: 51_200,
  };

  const kpis: Kpi[] = [
    {
      label: 'Total Views',
      value: fmtCompact(totalViewsByRange[range]),
      change: range === '7d' ? 18.4 : change(),
    },
    {
      label: 'Profile Views',
      value: fmtCompact(totalViewsByRange[range] * 0.22),
      change: change(),
    },
    {
      label: 'New Followers',
      value: fmtCompact(followersByRange[range]),
      change: change(),
    },
    {
      label: 'Avg. View Time',
      value: fmtViewTime(viewTimeByRange[range]),
      change: change(),
    },
  ];

  const multiplier: Record<RangeKey, number> = { '7d': 1, '28d': 3.4, '90d': 9.5, lifetime: 26 };
  const content: ContentItem[] = CONTENT_TITLES.map((title, i) => {
    const views = Math.round(48_200 * multiplier[range] * r(0.55, 1.45) * (1 - i * 0.11));
    return {
      id: `${range}-${i}`,
      title,
      thumb: THUMBS[i % THUMBS.length],
      views,
      screenshots: Math.round(views * r(0.026, 0.038)),
      shares: Math.round(views * r(0.014, 0.022)),
      replies: Math.round(views * r(0.008, 0.014)),
      completion: Math.round(r(62, 94)),
    };
  });

  const audience = {
    age: normalizeRows(
      [
        ['18-24', 46],
        ['25-34', 34],
        ['35-44', 14],
        ['45+', 6],
      ],
      rand,
    ),
    gender: normalizeRows(
      [
        ['Women', 56],
        ['Men', 41],
        ['Other', 3],
      ],
      rand,
    ),
    locations: normalizeRows(
      [
        ['Lagos, NG', 24],
        ['London, UK', 18],
        ['New York, US', 15],
        ['Accra, GH', 12],
        ['Toronto, CA', 9],
        ['Nairobi, KE', 8],
      ],
      rand,
    ),
  };

  return { kpis, trend, content, audience };
}

function ChangePill({ change }: { change: number }) {
  const up = change >= 0;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
        up ? 'bg-[#10B981]/10 text-[#059669]' : 'bg-[#EF4444]/10 text-[#DC2626]'
      }`}
    >
      <Triangle className={`h-2.5 w-2.5 fill-current ${up ? '' : 'rotate-180'}`} />
      {up ? '+' : ''}
      {change.toFixed(1)}%
    </span>
  );
}

function ChartTip({
  active,
  payload,
  label,
  format,
}: {
  active?: boolean;
  payload?: { value?: number }[];
  label?: string;
  format: (v: number) => string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl bg-[#111827] px-3 py-2 text-xs text-white shadow-xl">
      <p className="font-semibold text-white/70">{label}</p>
      <p className="mt-0.5 font-extrabold text-[#FFFC00]">{format(payload[0]?.value ?? 0)}</p>
    </div>
  );
}

function BarRow({ row, suffix = '' }: { row: AudienceRow; suffix?: string }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold text-black">{row.label}</span>
        <span className="font-bold text-[#6B7280]">
          {row.pct}
          {suffix}
        </span>
      </div>
      <div className="h-3 w-full overflow-hidden rounded-full border border-[#ECEEF2] bg-[#F1F2F4]">
        <div
          className="h-full rounded-full border border-black/70 bg-[#FFFC00] transition-all duration-500"
          style={{ width: `${Math.min(100, row.pct)}%` }}
        />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { profile } = useAuth();
  const [range, setRange] = useState<RangeKey>('7d');
  const [metric, setMetric] = useState<TrendMetricKey>('views');
  const [metricOpen, setMetricOpen] = useState(false);
  const [audienceTab, setAudienceTab] = useState<'age' | 'gender' | 'locations'>('age');
  const [selected, setSelected] = useState<ContentItem | null>(null);

  const data = useMemo(() => buildInsights(range), [range]);
  const metricLabel = TREND_METRICS.find((m) => m.key === metric)?.label ?? 'Total Views';
  const isRate = metric === 'engagement';
  const fmtValue = (v: number) => (isRate ? `${v.toFixed(1)}%` : fmtCompact(v));

  return (
    <div
      className="min-h-screen bg-[#F7F8FA] text-black"
      style={{ fontFamily: "'Inter', 'Plus Jakarta Sans', system-ui, sans-serif" }}
    >
      <header className="sticky top-0 z-20 border-b border-[#ECEEF2] bg-[#F7F8FA]/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 py-3 pl-4 pr-16 lg:pl-6">
          <h1 className="text-2xl font-extrabold tracking-tight">Insights</h1>
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="flex items-center gap-2 rounded-full bg-black px-4 py-2 text-sm font-bold text-white transition-transform active:scale-95"
              title="Export your insights"
            >
              <Download className="h-4 w-4" />
              Export
            </button>
            <Avatar
              name={profile?.full_name ?? 'Member'}
              id={profile?.id ?? 'me'}
              size="sm"
              avatarUrl={profile?.avatar_url || null}
            />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 pb-24 lg:px-6">
        <div className="flex gap-2 overflow-x-auto py-4">
          {RANGES.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setRange(item.key)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition-all active:scale-95 ${
                range === item.key
                  ? 'bg-[#FFFC00] text-black shadow-[0_2px_8px_rgba(0,0,0,0.12)]'
                  : 'border border-[#ECEEF2] bg-white text-[#6B7280] hover:text-black'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {data.kpis.map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl border border-[#ECEEF2] bg-white p-4 shadow-[0_1px_3px_rgba(16,24,40,0.06)]"
            >
              <p className="text-xs font-semibold text-[#6B7280]">{kpi.label}</p>
              <p className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">{kpi.value}</p>
              <div className="mt-3">
                <ChangePill change={kpi.change} />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-2xl border border-[#ECEEF2] bg-white p-4 shadow-[0_1px_3px_rgba(16,24,40,0.06)] sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-extrabold">Performance Trend</h2>
            <div className="relative">
              <button
                type="button"
                onClick={() => setMetricOpen((open) => !open)}
                className="flex items-center gap-1.5 rounded-full border border-[#ECEEF2] px-3 py-1.5 text-xs font-bold text-[#6B7280] hover:text-black"
              >
                {metricLabel}
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {metricOpen && (
                <div className="absolute right-0 z-10 mt-2 w-44 overflow-hidden rounded-xl border border-[#ECEEF2] bg-white shadow-lg">
                  {TREND_METRICS.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setMetric(item.key);
                        setMetricOpen(false);
                      }}
                      className={`block w-full px-4 py-2.5 text-left text-xs font-bold transition-colors ${
                        metric === item.key ? 'bg-[#FFFC00]/40 text-black' : 'text-[#6B7280] hover:bg-[#F7F8FA]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.trend} margin={{ top: 8, right: 4, bottom: 0, left: 4 }}>
                <defs>
                  <linearGradient id="goldFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FFFC00" stopOpacity={0.55} />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#ECEEF2" strokeDasharray="4 4" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#9CA3AF', fontSize: 11 }}
                  minTickGap={16}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={44}
                  tick={{ fill: '#9CA3AF', fontSize: 11 }}
                  tickFormatter={(value: number) => fmtValue(value)}
                />
                <Tooltip content={<ChartTip format={fmtValue} />} cursor={{ stroke: '#D1D5DB', strokeDasharray: '4 4' }} />
                <Area
                  type="monotone"
                  dataKey={metric}
                  stroke="#111111"
                  strokeWidth={2.5}
                  fill="url(#goldFill)"
                  dot={false}
                  activeDot={{ r: 4, fill: '#111111', stroke: '#FFFC00', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mt-4">
          <h2 className="text-base font-extrabold">Top Content</h2>
          <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
            {data.content.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item)}
                className="group relative aspect-[9/16] w-[108px] shrink-0 overflow-hidden rounded-2xl border border-[#ECEEF2] bg-[#F1F2F4] text-left shadow-[0_1px_3px_rgba(16,24,40,0.06)] transition-transform active:scale-95"
              >
                <img
                  src={item.thumb}
                  alt={item.title}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-2.5 pb-2.5 pt-8">
                  <p className="truncate text-[11px] font-bold text-white">{item.title}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-white/80">
                    <Eye className="h-3 w-3" />
                    {fmtCompact(item.views)}
                  </p>
                </div>
                <span className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/45 backdrop-blur">
                  <Play className="h-3 w-3 fill-white text-white" />
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-[#ECEEF2] bg-white p-4 shadow-[0_1px_3px_rgba(16,24,40,0.06)] sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-extrabold">Audience</h2>
            <div className="flex gap-1 rounded-full border border-[#ECEEF2] bg-[#F7F8FA] p-1">
              {(
                [
                  ['age', 'Age'],
                  ['gender', 'Gender'],
                  ['locations', 'Top Locations'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setAudienceTab(key)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                    audienceTab === key ? 'bg-[#FFFC00] text-black' : 'text-[#6B7280] hover:text-black'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-4 space-y-4">
            {data.audience[audienceTab].map((row) => (
              <BarRow key={row.label} row={row} suffix={audienceTab === 'locations' ? '%' : '%'} />
            ))}
          </div>
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50">
          <button type="button" aria-label="Close details" className="absolute inset-0 bg-black/40" onClick={() => setSelected(null)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:w-[420px] md:max-h-none md:rounded-none md:rounded-l-3xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-[#6B7280]">Content details</p>
                <h3 className="mt-1 text-xl font-extrabold">{selected.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-full p-2 text-[#6B7280] hover:bg-[#F7F8FA] hover:text-black"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 overflow-hidden rounded-2xl border border-[#ECEEF2]">
              <img src={selected.thumb} alt={selected.title} className="h-44 w-full object-cover" />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                { icon: Eye, label: 'Views', value: fmtCompact(selected.views) },
                { icon: Camera, label: 'Screenshots', value: fmtCompact(selected.screenshots) },
                { icon: Share2, label: 'Shares', value: fmtCompact(selected.shares) },
                { icon: MessageCircle, label: 'Replies', value: fmtCompact(selected.replies) },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div key={stat.label} className="rounded-2xl border border-[#ECEEF2] bg-[#F7F8FA] p-3">
                    <Icon className="h-4 w-4 text-[#6B7280]" />
                    <p className="mt-1.5 text-lg font-extrabold">{stat.value}</p>
                    <p className="text-xs font-semibold text-[#6B7280]">{stat.label}</p>
                  </div>
                );
              })}
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-bold">Completion Rate</span>
                <span className="font-extrabold">{selected.completion}%</span>
              </div>
              <div className="mt-2 h-3 w-full overflow-hidden rounded-full border border-[#ECEEF2] bg-[#F1F2F4]">
                <div
                  className="h-full rounded-full border border-black/70 bg-[#FFFC00] transition-all duration-500"
                  style={{ width: `${selected.completion}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-[#6B7280]">Share of viewers who watched this story to the end.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
