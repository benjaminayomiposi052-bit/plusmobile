import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import PostCard, { PostWithAuthor } from "@/components/PostCard";
import { Bookmark } from "lucide-react";

const Saved = () => {
  const { user } = useAuth();
  const [posts, setPosts] = useState<PostWithAuthor[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data: saves } = await supabase.from("saved_posts").select("post_id, created_at").eq("user_id", user.id).order("created_at", { ascending: false });
    const ids = (saves ?? []).map((s) => s.post_id);
    if (ids.length === 0) { setPosts([]); setLoading(false); return; }
    const { data } = await supabase
      .from("posts")
      .select("id, content, created_at, user_id, audio_url, audio_prompt, plays_count, media_url, media_kind, feeling, profiles!posts_user_id_profiles_fkey(username, display_name, avatar_url)")
      .in("id", ids);
    const order = new Map(ids.map((id, i) => [id, i]));
    const rows: PostWithAuthor[] = ((data ?? []) as any[])
      .map((p) => ({
        id: p.id, content: p.content, created_at: p.created_at, user_id: p.user_id,
        audio_url: p.audio_url, audio_prompt: p.audio_prompt, plays_count: p.plays_count,
        media_url: p.media_url, media_kind: p.media_kind, feeling: p.feeling,
        author: p.profiles,
      }))
      .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    setPosts(rows);
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-3">
      <Card className="flex items-center gap-3 p-4">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-primary-foreground shadow-[var(--shadow-glow)]" style={{ backgroundImage: "var(--gradient-warm)" }}>
          <Bookmark className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-bold">Saved</h1>
          <p className="truncate text-xs text-muted-foreground">Your bookmarked posts</p>
        </div>
      </Card>

      {loading ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">Loading…</Card>
      ) : posts.length === 0 ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">No saved posts yet. Tap the bookmark icon on any post to save it.</Card>
      ) : (
        <div className="space-y-3">
          {posts.map((p) => <PostCard key={p.id} post={p} />)}
        </div>
      )}
    </div>
  );
};

export default Saved;