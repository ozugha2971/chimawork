import { useEffect, useState } from 'react';
import { CalendarDays, Plus, Loader2, X, MapPin, Clock, Check } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { formatDate, formatTime } from '../lib/utils';

export default function Events() {
  const { profile } = useAuth();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', event_date: '', location: '' });

  const loadEvents = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('events')
      .select('id, title, description, event_date, location, created_at, rsvp_count:event_rsvps(count)')
      .order('event_date', { ascending: true });
    if (data) setEvents(data.map((e: any) => ({ ...e, rsvp_count: e.rsvp_count?.[0]?.count ?? 0 })));
    setLoading(false);
  };

  useEffect(() => { loadEvents(); }, []);

  const createEvent = async () => {
    if (!form.title.trim() || !profile) return;
    await supabase.from('events').insert({
      title: form.title.trim(),
      description: form.description.trim() || null,
      event_date: form.event_date || new Date().toISOString(),
      location: form.location.trim() || null,
      created_by: profile.id,
    });
    setForm({ title: '', description: '', event_date: '', location: '' });
    setShowNew(false);
    loadEvents();
  };

  const rsvp = async (eventId: string) => {
    if (!profile) return;
    await supabase.from('event_rsvps').upsert({ event_id: eventId, user_id: profile.id, status: 'going' });
    loadEvents();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <CalendarDays className="w-7 h-7 text-gold-400" />
          <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">Events</h1>
        </div>
        <button onClick={() => setShowNew(true)} className="btn-gold flex items-center gap-2">
          <Plus className="w-4 h-4" /> New Event
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 text-gold-400 animate-spin" /></div>
      ) : events.length === 0 ? (
        <div className="card p-12 text-center">
          <CalendarDays className="w-12 h-12 text-gold-500/30 mx-auto mb-3" />
          <p className="text-ink-300">No events yet. Create one!</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {events.map((e) => (
            <div key={e.id} className="card card-hover p-5">
              <h3 className="font-serif font-semibold text-gold-200 text-lg">{e.title}</h3>
              {e.description && <p className="text-sm text-ink-300 mt-1">{e.description}</p>}
              <div className="flex items-center gap-4 mt-3 text-xs text-ink-300">
                <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-gold-400" />{formatDate(e.event_date)}</span>
                {e.location && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-gold-400" />{e.location}</span>}
              </div>
              <div className="flex items-center justify-between mt-4">
                <span className="chip chip-gold">{e.rsvp_count} going</span>
                <button onClick={() => rsvp(e.id)} className="btn-ghost flex items-center gap-1.5 py-2">
                  <Check className="w-4 h-4" /> RSVP
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={() => setShowNew(false)}>
          <div className="card p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-serif font-bold text-gold-300">New Event</h2>
              <button onClick={() => setShowNew(false)} className="p-1 rounded-lg hover:bg-ink-700"><X className="w-5 h-5 text-ink-300" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label">Title</label>
                <input className="input-field" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div>
                <label className="label">Description</label>
                <textarea className="input-field resize-none" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div>
                <label className="label">Date & Time</label>
                <input type="datetime-local" className="input-field" value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} />
              </div>
              <div>
                <label className="label">Location</label>
                <input className="input-field" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Online or physical location" />
              </div>
              <button onClick={createEvent} disabled={!form.title.trim()} className="btn-gold w-full disabled:opacity-50">Create Event</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
