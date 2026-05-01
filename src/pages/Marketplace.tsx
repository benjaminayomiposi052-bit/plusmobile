import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Store, Plus, Search, MapPin, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router-dom";

interface Listing {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  price: number;
  currency: string;
  category: string | null;
  location: string | null;
  image_url: string | null;
  status: string;
  created_at: string;
  profiles?: { username: string; display_name: string | null; avatar_url: string | null } | null;
}

const CATS = ["All", "Electronics", "Furniture", "Clothing", "Vehicles", "Music Gear", "Books", "Home", "Other"];

const Marketplace = () => {
  const { user } = useAuth();
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("All");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", price: "", category: "Electronics", location: "", image_url: "" });
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("marketplace_listings")
      .select("*, profiles!marketplace_listings_user_id_fkey(username, display_name, avatar_url)")
      .order("created_at", { ascending: false })
      .limit(60);
    if (!error && data) setListings(data as any);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const submit = async () => {
    if (!user) return;
    if (!form.title.trim() || !form.price) { toast.error("Title and price are required"); return; }
    setSubmitting(true);
    const { error } = await supabase.from("marketplace_listings").insert({
      user_id: user.id,
      title: form.title.trim(),
      description: form.description.trim() || null,
      price: Number(form.price),
      category: form.category,
      location: form.location.trim() || null,
      image_url: form.image_url.trim() || null,
    });
    setSubmitting(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Listing posted");
    setOpen(false);
    setForm({ title: "", description: "", price: "", category: "Electronics", location: "", image_url: "" });
    load();
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("marketplace_listings").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    setListings((l) => l.filter((x) => x.id !== id));
    toast.success("Removed");
  };

  const filtered = listings.filter((l) => {
    if (cat !== "All" && l.category !== cat) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return l.title.toLowerCase().includes(q) || (l.description || "").toLowerCase().includes(q);
  });

  return (
    <div className="space-y-3">
      <Card className="flex items-center gap-3 p-4">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-primary-foreground shadow-[var(--shadow-glow)]" style={{ backgroundImage: "var(--gradient-warm)" }}>
          <Store className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-bold">Marketplace</h1>
          <p className="truncate text-xs text-muted-foreground">Buy and sell with people on plus</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="rounded-full"><Plus className="h-4 w-4" /> Sell</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Post a listing</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <Textarea placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <Input type="number" placeholder="Price (USD)" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
                  {CATS.filter((c) => c !== "All").map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <Input placeholder="Location (optional)" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              <Input placeholder="Image URL (optional)" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
            </div>
            <DialogFooter>
              <Button onClick={submit} disabled={submitting}>{submitting ? "Posting…" : "Post listing"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Card>

      <Card className="space-y-3 p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search listings" className="h-10 rounded-full pl-9" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CATS.map((c) => (
            <button key={c} type="button" onClick={() => setCat(c)} className={`rounded-full px-3 py-1 text-xs font-medium transition-all active:scale-95 ${cat === c ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground hover:bg-secondary/80"}`}>{c}</button>
          ))}
        </div>
      </Card>

      {loading ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">Loading listings…</Card>
      ) : filtered.length === 0 ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">No listings yet. Be the first to post one!</Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {filtered.map((l) => {
            const name = l.profiles?.display_name || l.profiles?.username || "Seller";
            return (
              <Card key={l.id} className="overflow-hidden">
                {l.image_url ? (
                  <img src={l.image_url} alt={l.title} className="h-44 w-full object-cover" loading="lazy" />
                ) : (
                  <div className="grid h-44 place-items-center bg-secondary text-muted-foreground"><Store className="h-10 w-10 opacity-50" /></div>
                )}
                <div className="space-y-2 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="line-clamp-1 font-semibold">{l.title}</h3>
                    <span className="font-bold text-primary">${Number(l.price).toFixed(2)}</span>
                  </div>
                  {l.description && <p className="line-clamp-2 text-xs text-muted-foreground">{l.description}</p>}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <Link to={l.profiles?.username ? `/u/${l.profiles.username}` : "#"} className="flex min-w-0 items-center gap-2">
                      <Avatar className="h-6 w-6">
                        {l.profiles?.avatar_url && <AvatarImage src={l.profiles.avatar_url} />}
                        <AvatarFallback className="text-[10px]">{name.slice(0, 2).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <span className="truncate text-xs text-muted-foreground">{name}</span>
                    </Link>
                    {l.location && <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{l.location}</span>}
                  </div>
                  <div className="flex gap-2 pt-1">
                    {l.profiles?.username && (
                      <Button asChild size="sm" variant="secondary" className="flex-1 rounded-full">
                        <Link to={`/messages/${l.profiles.username}`}>Message seller</Link>
                      </Button>
                    )}
                    {user?.id === l.user_id && (
                      <Button size="sm" variant="ghost" onClick={() => remove(l.id)} className="rounded-full"><Trash2 className="h-4 w-4" /></Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Marketplace;