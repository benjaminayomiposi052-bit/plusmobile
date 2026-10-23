import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Play, Pause, CalendarDays, MapPin, TrendingUp, Music as MusicIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

interface TrendTrack {
  id: string;
  title: string;
  artist: string;
  artwork: string;
  duration: number;
}

interface UpcomingEvent {
  id: string;
  title: string;
  starts_at: string;
  location: string | null;
}

const TRENDING_TAGS = [
  { tag: "#lofi", meta: "2.4k tracks" },
  { tag: "#sunsetvibes", meta: "892 posts" },
  { tag: "#aimusic", meta: "1.1k tracks" },
  { tag: "#latenight", meta: "534 posts" },
];

const formatCount = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : `${n}`;

const formatTime = (s: number) => {
  if (!isFinite(s) || s < 0) return "0:00";
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60).toString().padStart(2, "0");
  return `${m}:${ss}`;
};

const DiscoverRail = () => {
  const [tracks, setTracks] = useState<TrendTrack[]>([]);
  const [events, setEvents] = useState<UpcomingEvent[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(
          "https://discoveryprovider.audius.co/v1/tracks/trending?app_name=plus&limit=5"
        );
        const json = await res.json();
        const list: TrendTrack[] = (json.data || [])
          .filter((r: any) => r.id && !r.is_delete)
          .map((r: any) => ({
            id: r.id,
            title: r.title,
            artist: r.user?.name || r.user?.handle || "Unknown",
            artwork: r.artwork?.["150x150"] || r.artwork?.["480x480"] || "",
            duration: r.duration ?? 0,
          }));
        if (active) setTracks(list);
      } catch {
        /* trending is best-effort */
      }
      const { data: evs } = await supabase
        .from("events")
        .select("id, title, starts_at, location")
        .gte("starts_at", new Date().toISOString())
        .order("starts_at", { ascending: true })
        .limit(3);
      if (active) setEvents((evs ?? []) as UpcomingEvent[]);
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const togglePlay = (t: TrendTrack) => {
    if (playingId === t.id && audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setPlayingId(null);
      return;
    }
    audioRef.current?.pause();
    const a = new Audio(
      `https://discoveryprovider.audius.co/v1/tracks/${t.id}/stream?app_name=plus`
    );
    audioRef.current = a;
    a.play().catch(() => {});
    a.onended = () => setPlayingId(null);
    a.ontimeupdate = () => setProgress(a.currentTime);
    setPlayingId(t.id);
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <TrendingUp className="h-4 w-4" /> Trending Topics
        </h3>
        <div className="space-y-2">
          {TRENDING_TAGS.map((t) => (
            <Link
              key={t.tag}
              to="/ai/music"
              className="block rounded-lg px-2 py-1.5 transition-colors duration-100 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="text-sm font-semibold gradient-text">{t.tag}</div>
              <div className="text-xs text-muted-foreground">{t.meta}</div>
            </Link>
          ))}
        </div>
      </Card>

      {tracks.length > 0 && (
        <Card className="p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <MusicIcon className="h-4 w-4" /> Popular Music
          </h3>
          <div className="space-y-2">
            {tracks.map((t, i) => {
              const isPlaying = playingId === t.id;
              return (
                <div
                  key={t.id}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors duration-100 hover:bg-secondary"
                >
                  <button
                    type="button"
                    onClick={() => togglePlay(t)}
                    aria-label={isPlaying ? `Pause ${t.title}` : `Play ${t.title}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform duration-100 active:scale-90"
                  >
                    {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
                  </button>
                  {t.artwork && (
                    <img
                      src={t.artwork}
                      alt=""
                      className="h-9 w-9 shrink-0 rounded-md object-cover"
                      loading="lazy"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      <span className="text-xs text-muted-foreground">{i + 1}. </span>
                      {t.title}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{t.artist}</p>
                  </div>
                  {isPlaying ? (
                    <span className="shrink-0 text-[10px] tabular-nums text-primary">
                      {formatTime(progress)}
                    </span>
                  ) : (
                    <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
                      {formatCount(t.duration)}s
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {events.length > 0 && (
        <Card className="p-4">
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Events</h3>
          <div className="space-y-3">
            {events.map((e) => (
              <Link
                key={e.id}
                to="/events"
                className="block rounded-lg px-2 py-1.5 transition-colors duration-100 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <p className="truncate text-sm font-medium">{e.title}</p>
                <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                  <CalendarDays className="h-3 w-3 shrink-0" />
                  {new Date(e.starts_at).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                  })}
                  {e.location && (
                    <>
                      <MapPin className="ml-1 h-3 w-3 shrink-0" />
                      <span className="truncate">{e.location}</span>
                    </>
                  )}
                </p>
              </Link>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};

export default DiscoverRail;
