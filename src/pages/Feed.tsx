import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import Composer from "@/components/Composer";
import PostCard, { PostWithAuthor } from "@/components/PostCard";

const Feed = () => {
  const { user } = useAuth();
  const [posts, setPosts] = useState<PostWithAuthor[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("posts")
      .select("id, content, created_at, user_id, audio_url, audio_prompt, plays_count, profiles!posts_user_id_profiles_fkey(username, display_name, avatar_url)")
      .order("created_at", { ascending: false })
      .limit(50);
    if (!error && data) {
      const rows = data.map((p: any) => ({
        id: p.id,
        content: p.content,
        created_at: p.created_at,
        user_id: p.user_id,
        audio_url: p.audio_url,
        audio_prompt: p.audio_prompt,
        plays_count: p.plays_count,
        author: p.profiles,
      }));
      setPosts(rows);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Realtime subscription
  useEffect(() => {
    const channel = supabase
      .channel("posts-feed")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "posts" },
        async (payload) => {
          const newPost = payload.new as {
            id: string;
            user_id: string;
            content: string | null;
            created_at: string;
            audio_url: string | null;
            audio_prompt: string | null;
            plays_count: number | null;
          };
          const { data: profile } = await supabase
            .from("profiles")
            .select("username, display_name, avatar_url")
            .eq("id", newPost.user_id)
            .maybeSingle();
          setPosts((prev) => {
            if (prev.find((p) => p.id === newPost.id)) return prev;
            return [{ ...newPost, author: profile }, ...prev];
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "posts" },
        (payload) => {
          const oldId = (payload.old as any).id;
          setPosts((prev) => prev.filter((p) => p.id !== oldId));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <div className="space-y-4">
      {user && <Composer />}
      {loading ? (
        <div className="flex justify-center py-10">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : posts.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-10 text-center text-muted-foreground">
          No posts yet. Be the first to share something.
        </div>
      ) : (
        posts.map((p) => <PostCard key={p.id} post={p} />)
      )}
    </div>
  );
};

export default Feed;