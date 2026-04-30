import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { useEffect, useRef, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ThumbsUp, MessageCircle, Share2, Headphones, Heart, Play, Pause } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import CommentsDialog from "./CommentsDialog";

export interface PostWithAuthor {
  id: string;
  content: string | null;
  created_at: string;
  user_id: string;
  audio_url?: string | null;
  audio_prompt?: string | null;
  plays_count?: number | null;
  media_url?: string | null;
  media_kind?: string | null;
  feeling?: string | null;
  author?: {
    username: string;
    display_name: string | null;
    avatar_url: string | null;
  } | null;
}

const initials = (name: string) =>
  name.split(" ").map(s => s[0]).join("").slice(0, 2).toUpperCase();

const formatCount = (n: number) => {
  if (n < 1000) return `${n}`;
  if (n < 10000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  if (n < 1000000) return `${Math.round(n / 1000)}k`;
  return `${(n / 1000000).toFixed(1).replace(/\.0$/, "")}m`;
};

const PostCard = ({ post }: { post: PostWithAuthor }) => {
  const { user } = useAuth();
  const name = post.author?.display_name || post.author?.username || "User";
  const username = post.author?.username || "";
  const isMusic = !!post.audio_url;

  const [likeCount, setLikeCount] = useState(0);
  const [liked, setLiked] = useState(false);
  const [busyLike, setBusyLike] = useState(false);
  const [commentCount, setCommentCount] = useState(0);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [plays, setPlays] = useState(post.plays_count ?? 0);
  const playedOnce = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  // Load like + comment counts
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [{ count: lc }, { count: cc }, likedRes] = await Promise.all([
        supabase
          .from("post_likes")
          .select("*", { count: "exact", head: true })
          .eq("post_id", post.id),
        supabase
          .from("post_comments")
          .select("*", { count: "exact", head: true })
          .eq("post_id", post.id),
        user
          ? supabase
              .from("post_likes")
              .select("post_id")
              .eq("post_id", post.id)
              .eq("user_id", user.id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      if (cancelled) return;
      setLikeCount(lc ?? 0);
      setCommentCount(cc ?? 0);
      setLiked(!!likedRes.data);
    })();
    return () => {
      cancelled = true;
    };
  }, [post.id, user]);

  // Realtime: keep counts fresh
  useEffect(() => {
    const channel = supabase
      .channel(`post-engagement-${post.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "post_likes", filter: `post_id=eq.${post.id}` },
        () => setLikeCount((c) => c + 1),
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "post_likes", filter: `post_id=eq.${post.id}` },
        () => setLikeCount((c) => Math.max(0, c - 1)),
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "post_comments", filter: `post_id=eq.${post.id}` },
        () => setCommentCount((c) => c + 1),
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "post_comments", filter: `post_id=eq.${post.id}` },
        () => setCommentCount((c) => Math.max(0, c - 1)),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [post.id]);

  const toggleLike = async () => {
    if (!user || busyLike) return;
    setBusyLike(true);
    if (liked) {
      setLiked(false);
      setLikeCount((c) => Math.max(0, c - 1));
      const { error } = await supabase
        .from("post_likes")
        .delete()
        .eq("post_id", post.id)
        .eq("user_id", user.id);
      if (error) {
        setLiked(true);
        setLikeCount((c) => c + 1);
        toast.error(error.message);
      }
    } else {
      setLiked(true);
      setLikeCount((c) => c + 1);
      const { error } = await supabase
        .from("post_likes")
        .insert({ post_id: post.id, user_id: user.id });
      if (error) {
        setLiked(false);
        setLikeCount((c) => Math.max(0, c - 1));
        if (!error.message.toLowerCase().includes("duplicate")) toast.error(error.message);
      }
    }
    setBusyLike(false);
  };

  const share = async () => {
    const url = `${window.location.origin}/u/${username}`;
    const shareData = {
      title: isMusic ? `🎵 ${post.audio_prompt ?? "A track on Pulse"}` : `${name} on Pulse`,
      text: post.content ?? post.audio_prompt ?? "",
      url,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      /* user dismissed */
    }
  };

  const handlePlay = async () => {
    setIsPlaying(true);
    if (playedOnce.current || !user) return;
    playedOnce.current = true;
    setPlays((p) => p + 1);
    const { data, error } = await supabase.rpc("increment_post_plays", { _post_id: post.id });
    if (error) {
      playedOnce.current = false;
      setPlays((p) => Math.max(0, p - 1));
      return;
    }
    if (typeof data === "number") setPlays(data);
  };

  const togglePlay = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) a.play();
    else a.pause();
  };

  const formatTime = (s: number) => {
    if (!isFinite(s) || s < 0) return "0:00";
    const m = Math.floor(s / 60);
    const ss = Math.floor(s % 60).toString().padStart(2, "0");
    return `${m}:${ss}`;
  };

  return (
    <Card className="overflow-hidden shadow-[var(--shadow-card)]">
      <div className="flex items-center gap-3 px-4 pt-3">
        <Link to={`/u/${username}`} className="shrink-0">
          <Avatar className="h-10 w-10">
            {post.author?.avatar_url && <AvatarImage src={post.author.avatar_url} />}
            <AvatarFallback className="bg-primary text-primary-foreground">
              {initials(name)}
            </AvatarFallback>
          </Avatar>
        </Link>
        <div className="min-w-0 flex-1">
          <Link to={`/u/${username}`} className="block truncate text-[15px] font-semibold hover:underline">
            {name}
            {post.feeling && (
              <span className="ml-1 font-normal text-muted-foreground">is feeling {post.feeling}</span>
            )}
          </Link>
          <div className="text-xs text-muted-foreground">
            {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })} · @{username}
          </div>
        </div>
      </div>
      {post.content && (
        <p className="whitespace-pre-wrap break-words px-4 pb-3 pt-2 text-[15px] leading-relaxed text-foreground">
          {post.content}
        </p>
      )}
      {post.media_url && (
        <div className="mx-4 mb-3 overflow-hidden rounded-2xl bg-secondary">
          {post.media_kind === "video" ? (
            <video
              src={post.media_url}
              controls
              playsInline
              preload="metadata"
              controlsList="nodownload"
              className="w-full max-h-[600px] bg-black object-contain"
            />
          ) : (
            <img src={post.media_url} alt="post attachment" className="w-full max-h-[520px] object-contain" loading="lazy" />
          )}
        </div>
      )}
      {post.audio_url && (
        <div
          className="relative mx-4 mb-3 overflow-hidden rounded-2xl p-4 text-primary-foreground shadow-[var(--shadow-glow)]"
          style={{ backgroundImage: "var(--gradient-warm)" }}
        >
          {/* decorative blurred glow */}
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/20 blur-3xl" />
          <div className="relative flex items-center gap-3">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Pause" : "Play"}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-foreground shadow-md transition-transform hover:scale-105 active:scale-95"
            >
              {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold">
                  {post.audio_prompt ?? "Generated track"}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-[11px] opacity-90">
                <span className="flex items-center gap-1">
                  <Headphones className="h-3 w-3" />
                  {formatCount(plays)} {plays === 1 ? "play" : "plays"}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Heart className="h-3 w-3" />
                  {formatCount(likeCount)}
                </span>
                <span>•</span>
                <span>AI track</span>
              </div>
            </div>
            <div
              className={`bar-wave hidden items-end gap-[3px] text-white/95 sm:flex ${
                isPlaying ? "" : "opacity-50"
              }`}
              aria-hidden="true"
            >
              {[0.1, 0.25, 0.05, 0.3, 0.15, 0.2, 0.0].map((d, i) => (
                <span
                  key={i}
                  style={{
                    height: `${18 + (i % 3) * 6}px`,
                    animationDelay: `${d}s`,
                    animationPlayState: isPlaying ? "running" : "paused",
                  }}
                />
              ))}
            </div>
          </div>

          {/* progress bar */}
          <div className="relative mt-3">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-white transition-[width] duration-150"
                style={{ width: `${duration ? (progress / duration) * 100 : 0}%` }}
              />
            </div>
            <div className="mt-1 flex justify-between text-[10px] opacity-80">
              <span>{formatTime(progress)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          <audio
            ref={audioRef}
            preload="metadata"
            src={post.audio_url}
            onPlay={handlePlay}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            className="hidden"
          />
        </div>
      )}

      {(likeCount > 0 || commentCount > 0) && (
        <div className="flex items-center justify-between px-4 py-1 text-xs text-muted-foreground">
          <span>
            {likeCount > 0 && (
              <>
                <span className="mr-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
                  ♥
                </span>
                {formatCount(likeCount)}
              </>
            )}
          </span>
          <span>
            {commentCount > 0 && (
              <button onClick={() => setCommentsOpen(true)} className="hover:underline">
                {formatCount(commentCount)} {commentCount === 1 ? "comment" : "comments"}
              </button>
            )}
          </span>
        </div>
      )}

      <div className="mx-4 grid grid-cols-3 gap-1 border-t border-border py-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={toggleLike}
          className={liked ? "text-primary" : "text-muted-foreground hover:text-primary"}
        >
          <ThumbsUp className={`h-5 w-5 ${liked ? "fill-current" : ""}`} /> Like
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setCommentsOpen(true)}
          className="text-muted-foreground hover:text-foreground"
        >
          <MessageCircle className="h-5 w-5" /> Comment
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={share}
          className="text-muted-foreground hover:text-foreground"
        >
          <Share2 className="h-5 w-5" /> Share
        </Button>
      </div>

      <CommentsDialog
        postId={post.id}
        open={commentsOpen}
        onOpenChange={setCommentsOpen}
        onCountChange={setCommentCount}
      />
    </Card>
  );
};

export default PostCard;