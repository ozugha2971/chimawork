import { Droplet, Sparkles, Users, Radio, Coins, Wand2, ChevronRight } from 'lucide-react';

export default function Gate({ onEnter }: { onEnter: () => void }) {
  const features = [
    { icon: Radio, title: 'Voice Rooms', desc: 'Drop in and talk live with filters' },
    { icon: Users, title: 'Community', desc: 'Groups, events, and members' },
    { icon: Coins, title: 'Creator Economy', desc: 'Tip creators and mint NFT badges' },
    { icon: Wand2, title: 'AI Studio', desc: 'Captions, translations, avatars' },
  ];

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-gold-500/10 blur-3xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full bg-gold-300/5 blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
      </div>

      <div className="relative z-10 max-w-4xl w-full text-center">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-gold-300 to-gold-500 shadow-gold-lg mb-6 animate-slide-up">
          <Droplet className="w-10 h-10 text-ink-900" fill="currentColor" />
        </div>
        <h1 className="text-6xl md:text-7xl font-serif font-bold text-gold-300 embossed-text tracking-wide mb-3 animate-slide-up">
          BLOODLINE
        </h1>
        <p className="text-lg text-ink-300 mb-2 animate-slide-up" style={{ animationDelay: '0.1s' }}>
          A premium social platform forged in gold.
        </p>
        <div className="inline-flex items-center gap-2 chip chip-gold mb-12 animate-slide-up" style={{ animationDelay: '0.2s' }}>
          <Sparkles className="w-3.5 h-3.5" />
          <span>AI-powered · Voice · Creator economy</span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-12">
          {features.map((f, i) => {
            const Icon = f.icon;
            return (
              <div key={i} className="card card-hover p-5 text-left animate-slide-up" style={{ animationDelay: `${0.3 + i * 0.1}s` }}>
                <Icon className="w-7 h-7 text-gold-400 mb-3" />
                <h3 className="font-serif font-semibold text-gold-200 mb-1">{f.title}</h3>
                <p className="text-xs text-ink-300">{f.desc}</p>
              </div>
            );
          })}
        </div>

        <button onClick={onEnter} className="btn-gold text-lg px-8 py-4 inline-flex items-center gap-2 animate-slide-up" style={{ animationDelay: '0.7s' }}>
          Enter BLOODLINE
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
