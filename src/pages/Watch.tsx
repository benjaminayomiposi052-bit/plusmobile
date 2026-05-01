import { useEffect, useState, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Video as VideoIcon } from "lucide-react";

interface VideoPost {
  id: string;
  content: string | null;
  media_url: string;
  created_at: string;
  user_id: string;
  profiles?: { username: string; display_name: string | null; avatar_url: string | null } | null;
}

const VideoCard = ({ v }: { v: VideoPost }) => {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio > 0.6) {
          el.play().catch(() => {});
        } else {
          el.pause();
        }
      },
      { threshold: [0, 0.6, 1] },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const name = v.profiles?.display_name || v.profiles?.username || "User";
  return (
    <Card className="overflow-hidden">
      <video ref={ref} src={v.media_url} controls playsInline loop muted className="h-auto w-full bg-black" />
      <div className="space-y-2 p-3">
        <div className="flex items-center gap-2">
          <Link to={v.profiles?.username ? `/u/${v.profiles.username}` : "#"}>
            <Avatar className="h-8 w-8">
              {v.profiles?.avatar_url && <AvatarImage src={v.profiles.avatar_url} />}
              <AvatarFallback className="text-xs">{name.slice(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
          </Link>
          <Link to={v.profiles?.username ? `/u/${v.profiles.username}` : "#"} className="truncate text-sm font-semibold hover:underline">{name}</Link>
        </div>
        {v.content && <p className="line-clamp-2 text-sm text-muted-foreground">{v.content}</p>}
      </div>
    </Card>
  );
};

const Watch = () => {
  const [videos, setVideos] = useState<VideoPost[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("posts")
      .select("id, content, created_at, user_id, media_url, media_kind, profiles!posts_user_id_profiles_fkey(username, display_name, avatar_url)")
      .eq("media_kind", "video")
      .not("media_url", "is", null)
      .order("created_at", { ascending: false })
      .limit(40);
    if (!error && data) setVideos(data as any);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-3">
      <Card className="flex items-center gap-3 p-4">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-primary-foreground shadow-[var(--shadow-glow)]" style={{ backgroundImage: "var(--gradient-warm)" }}>
          <VideoIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-bold">Watch</h1>
          <p className="truncate text-xs text-muted-foreground">Videos from people on plus</p>
        </div>
      </Card>

      {loading ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">Loading videos…</Card>
      ) : videos.length === 0 ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">No videos yet. Post a video from the home feed!</Card>
      ) : (
        <div className="space-y-3">
          {videos.map((v) => <VideoCard key={v.id} v={v} />)}
        </div>
      )}
    </div>
  );
};

export default Watch;