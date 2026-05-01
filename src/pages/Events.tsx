import { useEffect, useState, useCallback } from "react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Calendar, Plus, MapPin, Users as UsersIcon, Trash2, Check } from "lucide-react";
import { toast } from "sonner";

interface EventRow {
  id: string;
  host_id: string;
  title: string;
  description: string | null;
  location: string | null;
  cover_url: string | null;
  starts_at: string;
  ends_at: string | null;
  profiles?: { username: string; display_name: string | null } | null;
}

const Events = () => {
  const { user } = useAuth();
  const [events, setEvents] = useState<EventRow[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [going, setGoing] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", location: "", cover_url: "", starts_at: "", ends_at: "" });
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: evs } = await supabase
      .from("events")
      .select("*, profiles!events_host_id_fkey(username, display_name)")
      .order("starts_at", { ascending: true })
      .limit(60);
    const list = (evs ?? []) as any[];
    setEvents(list);
    const ids = list.map((e) => e.id);
    if (ids.length > 0) {
      const { data: rsvps } = await supabase.from("event_rsvps").select("event_id, user_id").in("event_id", ids);
      const c: Record<string, number> = {};
      const mine = new Set<string>();
      (rsvps ?? []).forEach((r: any) => {
        c[r.event_id] = (c[r.event_id] ?? 0) + 1;
        if (user && r.user_id === user.id) mine.add(r.event_id);
      });
      setCounts(c);
      setGoing(mine);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const submit = async () => {
    if (!user) return;
    if (!form.title.trim() || !form.starts_at) { toast.error("Title and start time required"); return; }
    setSubmitting(true);
    const { error } = await supabase.from("events").insert({
      host_id: user.id,
      title: form.title.trim(),
      description: form.description.trim() || null,
      location: form.location.trim() || null,
      cover_url: form.cover_url.trim() || null,
      starts_at: new Date(form.starts_at).toISOString(),
      ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
    });
    setSubmitting(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Event created");
    setOpen(false);
    setForm({ title: "", description: "", location: "", cover_url: "", starts_at: "", ends_at: "" });
    load();
  };

  const toggleRsvp = async (eventId: string) => {
    if (!user) return;
    const isGoing = going.has(eventId);
    if (isGoing) {
      const { error } = await supabase.from("event_rsvps").delete().eq("event_id", eventId).eq("user_id", user.id);
      if (error) { toast.error(error.message); return; }
      setGoing((s) => { const n = new Set(s); n.delete(eventId); return n; });
      setCounts((c) => ({ ...c, [eventId]: Math.max(0, (c[eventId] ?? 1) - 1) }));
    } else {
      const { error } = await supabase.from("event_rsvps").insert({ event_id: eventId, user_id: user.id, status: "going" });
      if (error) { toast.error(error.message); return; }
      setGoing((s) => new Set(s).add(eventId));
      setCounts((c) => ({ ...c, [eventId]: (c[eventId] ?? 0) + 1 }));
    }
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("events").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    setEvents((l) => l.filter((x) => x.id !== id));
  };

  return (
    <div className="space-y-3">
      <Card className="flex items-center gap-3 p-4">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-primary-foreground shadow-[var(--shadow-glow)]" style={{ backgroundImage: "var(--gradient-warm)" }}>
          <Calendar className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-bold">Events</h1>
          <p className="truncate text-xs text-muted-foreground">Discover, host, and RSVP</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="rounded-full"><Plus className="h-4 w-4" /> Host</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Create event</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <Textarea placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              <Input placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              <Input placeholder="Cover image URL (optional)" value={form.cover_url} onChange={(e) => setForm({ ...form, cover_url: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-muted-foreground">Starts</label>
                  <Input type="datetime-local" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Ends (optional)</label>
                  <Input type="datetime-local" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={submit} disabled={submitting}>{submitting ? "Creating…" : "Create event"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Card>

      {loading ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">Loading events…</Card>
      ) : events.length === 0 ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">No events yet. Be the first to host one!</Card>
      ) : (
        <div className="space-y-3">
          {events.map((e) => {
            const isGoing = going.has(e.id);
            const host = e.profiles?.display_name || e.profiles?.username || "Host";
            return (
              <Card key={e.id} className="overflow-hidden">
                {e.cover_url ? (
                  <img src={e.cover_url} alt={e.title} className="h-40 w-full object-cover" loading="lazy" />
                ) : (
                  <div className="grid h-24 place-items-center bg-secondary text-muted-foreground"><Calendar className="h-8 w-8 opacity-50" /></div>
                )}
                <div className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold">{e.title}</h3>
                      <p className="text-xs text-muted-foreground">Hosted by {host}</p>
                    </div>
                    {user?.id === e.host_id && (
                      <Button size="icon" variant="ghost" onClick={() => remove(e.id)}><Trash2 className="h-4 w-4" /></Button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{format(new Date(e.starts_at), "PPp")}</span>
                    {e.location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{e.location}</span>}
                    <span className="flex items-center gap-1"><UsersIcon className="h-3 w-3" />{counts[e.id] ?? 0} going</span>
                  </div>
                  {e.description && <p className="text-sm text-muted-foreground">{e.description}</p>}
                  <Button onClick={() => toggleRsvp(e.id)} variant={isGoing ? "outline" : "default"} className="w-full rounded-full">
                    {isGoing ? <><Check className="h-4 w-4" /> Going</> : "RSVP"}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Events;