import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Users, UserPlus, Check, Search, MessageCircle } from "lucide-react";
import { toast } from "sonner";

interface ProfileLite {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
}

const initials = (name: string) =>
  name.split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase();

const Friends = () => {
  const { user } = useAuth();
  const [tab, setTab] = useState("discover");
  const [query, setQuery] = useState("");
  const [discover, setDiscover] = useState<ProfileLite[]>([]);
  const [followers, setFollowers] = useState<ProfileLite[]>([]);
  const [followingList, setFollowingList] = useState<ProfileLite[]>([]);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const [{ data: follows }, { data: backs }, { data: people }] = await Promise.all([
      supabase.from("follows").select("following_id, profiles!follows_following_profiles_fkey(id, username, display_name, avatar_url, bio)").eq("follower_id", user.id),
      supabase.from("follows").select("follower_id, profiles!follows_follower_profiles_fkey(id, username, display_name, avatar_url, bio)").eq("following_id", user.id),
      supabase.from("profiles").select("id, username, display_name, avatar_url, bio").neq("id", user.id).limit(50),
    ]);
    const ids = new Set((follows ?? []).map((f: any) => f.following_id));
    setFollowingIds(ids);
    setFollowingList(((follows ?? []) as any[]).map((f) => f.profiles).filter(Boolean));
    setFollowers(((backs ?? []) as any[]).map((f) => f.profiles).filter(Boolean));
    setDiscover(((people ?? []) as ProfileLite[]).filter((p) => !ids.has(p.id)));
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const toggleFollow = async (id: string) => {
    if (!user || busy.has(id)) return;
    setBusy((b) => new Set(b).add(id));
    const isFollowing = followingIds.has(id);
    if (isFollowing) {
      const { error } = await supabase.from("follows").delete().eq("follower_id", user.id).eq("following_id", id);
      if (error) toast.error(error.message);
      else {
        setFollowingIds((s) => { const n = new Set(s); n.delete(id); return n; });
        setFollowingList((l) => l.filter((p) => p.id !== id));
      }
    } else {
      const { error } = await supabase.from("follows").insert({ follower_id: user.id, following_id: id });
      if (error) toast.error(error.message);
      else {
        setFollowingIds((s) => new Set(s).add(id));
        const found = discover.find((p) => p.id === id) || followers.find((p) => p.id === id);
        if (found) setFollowingList((l) => [found, ...l]);
        toast.success("Following");
      }
    }
    setBusy((b) => { const n = new Set(b); n.delete(id); return n; });
  };

  const filterList = (list: ProfileLite[]) => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((p) => p.username.toLowerCase().includes(q) || (p.display_name || "").toLowerCase().includes(q));
  };

  const renderList = (list: ProfileLite[], emptyText: string) => {
    if (loading) return <div className="p-6 text-center text-sm text-muted-foreground">Loading…</div>;
    if (list.length === 0) return <div className="p-6 text-center text-sm text-muted-foreground">{emptyText}</div>;
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        {list.map((p) => {
          const name = p.display_name || p.username;
          const isFollowing = followingIds.has(p.id);
          return (
            <Card key={p.id} className="flex items-center gap-3 p-3">
              <Link to={`/u/${p.username}`}>
                <Avatar className="h-12 w-12">
                  {p.avatar_url && <AvatarImage src={p.avatar_url} />}
                  <AvatarFallback className="bg-primary text-primary-foreground">{initials(name)}</AvatarFallback>
                </Avatar>
              </Link>
              <div className="min-w-0 flex-1">
                <Link to={`/u/${p.username}`} className="block truncate text-sm font-semibold hover:underline">{name}</Link>
                <div className="truncate text-xs text-muted-foreground">@{p.username}</div>
                {p.bio && <div className="truncate text-xs text-muted-foreground">{p.bio}</div>}
              </div>
              <div className="flex flex-col gap-1">
                <Button size="sm" variant={isFollowing ? "outline" : "default"} onClick={() => toggleFollow(p.id)} disabled={busy.has(p.id)} className="rounded-full">
                  {isFollowing ? <><Check className="h-4 w-4" /> Following</> : <><UserPlus className="h-4 w-4" /> Follow</>}
                </Button>
                <Button size="sm" variant="ghost" asChild className="rounded-full">
                  <Link to={`/messages/${p.username}`}><MessageCircle className="h-4 w-4" /> Chat</Link>
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-3">
      <Card className="flex items-center gap-3 p-4">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-primary-foreground shadow-[var(--shadow-glow)]" style={{ backgroundImage: "var(--gradient-warm)" }}>
          <Users className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-bold">Friends</h1>
          <p className="truncate text-xs text-muted-foreground">Discover people, see followers, manage who you follow</p>
        </div>
      </Card>

      <Card className="p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or @username" className="h-10 rounded-full pl-9" />
        </div>
      </Card>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full">
          <TabsTrigger value="discover" className="flex-1">Discover</TabsTrigger>
          <TabsTrigger value="following" className="flex-1">Following ({followingList.length})</TabsTrigger>
          <TabsTrigger value="followers" className="flex-1">Followers ({followers.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="discover" className="mt-3">{renderList(filterList(discover), "No suggestions right now.")}</TabsContent>
        <TabsContent value="following" className="mt-3">{renderList(filterList(followingList), "You're not following anyone yet.")}</TabsContent>
        <TabsContent value="followers" className="mt-3">{renderList(filterList(followers), "No followers yet.")}</TabsContent>
      </Tabs>
    </div>
  );
};

export default Friends;