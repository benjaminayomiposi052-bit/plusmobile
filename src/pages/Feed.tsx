import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import Composer from "@/components/Composer";
import PostCard, { PostWithAuthor } from "@/components/PostCard";
import StoriesRail from "@/components/StoriesRail";
import QuickMusicGenerator from "@/components/QuickMusicGenerator";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

const Feed = () => {
  const { user } = useAuth();
  const [posts, setPosts] = useState<PostWithAuthor[]>([]);
  const [loading, setLoading] = useState(true);
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({});
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>({});
  const [likedSet, setLikedSet] = useState<Set<string>>(new Set());
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTag = searchParams.get("tag")?.trim().toLowerCase() ?? "";

  const loadEngagement = useCallback(async (ids: string[], uid: string | null) => {
    if (ids.length === 0) return;
    const [likesRes, commentsRes, mineRes] = await Promise.all([
      supabase.from("post_likes").select("post_id").in("post_id", ids),
      supabase.from("post_comments").select("post_id").in("post_id", ids),
      uid
        ? supabase
            .from("post_likes")
            .select("post_id")
            .in("post_id", ids)
            .eq("user_id", uid)
        : Promise.resolve({ data: [] as { post_id: string }[] }),
    ]);
    const lc: Record<string, number> = {};
    (likesRes.data ?? []).forEach((r: any) => {
      lc[r.post_id] = (lc[r.post_id] ?? 0) + 1;
    });
    const cc: Record<string, number> = {};
    (commentsRes.data ?? []).forEach((r: any) => {
      cc[r.post_id] = (cc[r.post_id] ?? 0) + 1;
    });
    const mine = new Set<string>(((mineRes as any).data ?? []).map((r: any) => r.post_id));
    setLikeCounts((prev) => ({ ...prev, ...lc, ...Object.fromEntries(ids.map((id) => [id, lc[id] ?? 0])) }));
    setCommentCounts((prev) => ({ ...prev, ...cc, ...Object.fromEntries(ids.map((id) => [id, cc[id] ?? 0])) }));
    setLikedSet((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (mine.has(id) ? next.add(id) : next.delete(id)));
      return next;
    });
  }, []);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("posts")
      .select("id, content, created_at, user_id, audio_url, audio_prompt, plays_count, media_url, media_kind, feeling, profiles!posts_user_id_profiles_fkey(username, display_name, avatar_url)")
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
        media_url: p.media_url,
        media_kind: p.media_kind,
        feeling: p.feeling,
        author: p.profiles,
      }));
      setPosts(rows);
      await loadEngagement(rows.map((r) => r.id), user?.id ?? null);
    }
    setLoading(false);
  }, [loadEngagement, user?.id]);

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
            media_url: string | null;
            media_kind: string | null;
            feeling: string | null;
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
          loadEngagement([newPost.id], user?.id ?? null);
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
  }, [loadEngagement, user?.id]);

  const updateLike = useCallback((postId: string, liked: boolean) => {
    setLikedSet((prev) => {
      const next = new Set(prev);
      if (liked) next.add(postId);
      else next.delete(postId);
      return next;
    });
    setLikeCounts((prev) => ({
      ...prev,
      [postId]: Math.max(0, (prev[postId] ?? 0) + (liked ? 1 : -1)),
    }));
  }, []);

  const updateCommentCount = useCallback((postId: string, n: number) => {
    setCommentCounts((prev) => ({ ...prev, [postId]: n }));
  }, []);

  const visiblePosts = activeTag
    ? posts.filter((post) => `${post.content ?? ""} ${post.audio_prompt ?? ""} ${post.feeling ?? ""}`.toLowerCase().includes(activeTag))
    : posts;

  return (
    <div className="space-y-4 animate-fade-in">
      <StoriesRail />
      {user && <Composer />}
      {user && <QuickMusicGenerator />}
      {activeTag && (
        <div className="flex items-center justify-between px-4 sm:px-0">
          <p className="text-sm font-semibold">Showing #{activeTag}</p>
          <Button variant="ghost" size="sm" onClick={() => setSearchParams({})} aria-label="Clear filter">
            <X className="h-4 w-4" /> Clear
          </Button>
        </div>
      )}
      {loading ? (
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <Card key={i} className="p-4">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
              <Skeleton className="mt-4 h-4 w-full" />
              <Skeleton className="mt-2 h-4 w-2/3" />
              <Skeleton className="mt-4 h-32 w-full rounded-2xl" />
            </Card>
          ))}
        </div>
      ) : visiblePosts.length === 0 ? (
        <Card className="border-dashed p-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-2xl">
            ✨
          </div>
          <h3 className="text-base font-semibold">{activeTag ? `No posts for #${activeTag}` : "Your feed is quiet"}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {activeTag ? "Try another topic or clear the filter." : "Share a thought or generate a track to kick things off."}
          </p>
        </Card>
      ) : (
        <div className="feed-grid">
        {visiblePosts.map((p) => (
          <div key={p.id} className={`feed-post-item animate-fade-in ${p.media_url ? "feed-post-media" : "feed-post-text"}`}>
            <PostCard
              post={p}
              likeCount={likeCounts[p.id] ?? 0}
              commentCount={commentCounts[p.id] ?? 0}
              liked={likedSet.has(p.id)}
              onLikeChange={updateLike}
              onCommentCountChange={updateCommentCount}
            />
          </div>
        ))}
        </div>
      )}
    </div>
  );
};

export default Feed;