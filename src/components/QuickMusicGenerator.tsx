import { useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Music, Loader2, Play, Pause, Search } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const MAX = 120;

const GENRES: { key: string; label: string; query: string }[] = [
  { key: "gospel", label: "Gospel", query: "gospel" },
  { key: "hiphop", label: "Hip-hop", query: "hip hop" },
  { key: "trap", label: "Trap", query: "trap" },
  { key: "rnb", label: "R&B", query: "r&b" },
  { key: "afrobeats", label: "Afrobeats", query: "afrobeats" },
  { key: "reggaeton", label: "Reggaeton", query: "reggaeton" },
  { key: "lofi", label: "Lo-fi", query: "lofi" },
  { key: "pop", label: "Pop", query: "pop hits" },
  { key: "rock", label: "Rock", query: "rock" },
  { key: "edm", label: "EDM", query: "edm" },
  { key: "jazz", label: "Jazz", query: "jazz" },
  { key: "classical", label: "Classical", query: "classical" },
];

type Track = {
  id: string;
  title: string;
  artist: string;
  artwork: string;
  preview: string;
  duration: number;
};

const QuickMusicGenerator = () => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const search = async () => {
    const base = query.trim();
    const genreDef = GENRES.find((g) => g.key === genre);
    const term = [genreDef?.query, base].filter(Boolean).join(" ").trim();
    if (!term) return;
    setSearching(true);
    try {
      const url = `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(term)}&limit=15&app_name=plus`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Search failed");
      const data = await res.json();
      const list: Track[] = (data.data || [])
        .filter((r: any) => r.id && !r.is_delete)
        .map((r: any) => ({
          id: r.id,
          title: r.title,
          artist: r.user?.name || r.user?.handle || "Unknown",
          artwork: r.artwork?.["150x150"] || r.artwork?.["480x480"] || "",
          preview: `https://discoveryprovider.audius.co/v1/tracks/${r.id}/stream?app_name=plus`,
          duration: r.duration || 0,
        }));
      setTracks(list);
      if (list.length === 0) toast.info("No results — try a different vibe");
    } catch (e: any) {
      toast.error(e.message || "Failed to search music");
    } finally {
      setSearching(false);
    }
  };

  const playTrack = (t: Track) => {
    if (playingId === t.id && audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setPlayingId(null);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const a = new Audio(t.preview);
    audioRef.current = a;
    a.play().catch(() => toast.error("Couldn't play preview"));
    a.onended = () => setPlayingId(null);
    setPlayingId(t.id);
  };

  if (!open) {
    return (
      <Card className="p-3 shadow-[var(--shadow-card)]">
        <Button
          type="button"
          onClick={() => setOpen(true)}
          variant="ghost"
          className="h-12 w-full justify-start gap-3 rounded-xl text-left"
        >
          <span
            className="flex h-9 w-9 items-center justify-center rounded-full text-primary-foreground"
            style={{ backgroundImage: "var(--gradient-warm)" }}
          >
            <Music className="h-4 w-4" />
          </span>
          <span className="flex-1">
            <span className="block text-sm font-semibold">Find music</span>
            <span className="block text-xs text-muted-foreground">
              Search real songs — gospel, hip-hop & more
            </span>
          </span>
          <Music className="h-5 w-5 text-primary" />
        </Button>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden p-0 shadow-[var(--shadow-card)]">
      <div
        className="space-y-3 p-4 text-primary-foreground"
        style={{ backgroundImage: "var(--gradient-warm)" }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Music className="h-4 w-4" />
            <span className="text-sm font-semibold">Find music</span>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-xs opacity-90 hover:underline"
          >
            Hide
          </button>
        </div>
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value.slice(0, MAX))}
          placeholder={
            genre
              ? "Refine (optional) — artist, song, mood…"
              : "Search a song, artist, or vibe"
          }
          className="h-10 rounded-full border-0 bg-white/15 text-primary-foreground placeholder:text-primary-foreground/70 focus-visible:ring-1 focus-visible:ring-white/50"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !searching) search();
          }}
        />

        <div>
          <p className="mb-1.5 text-xs opacity-90">Pick a genre</p>
          <div className="flex flex-wrap gap-1.5">
            {GENRES.map((s) => {
              const active = genre === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setGenre(active ? null : s.key)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-medium transition-all active:scale-95",
                    active
                      ? "bg-white text-foreground shadow-sm"
                      : "bg-white/15 text-primary-foreground hover:bg-white/25",
                  )}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 text-sm">
          <Button
            type="button"
            onClick={search}
            disabled={searching || (!genre && query.trim().length < 2)}
            className="rounded-full bg-white text-foreground hover:bg-white/90"
            size="sm"
          >
            {searching ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Searching…
              </>
            ) : (
              <>
                <Search className="h-4 w-4" /> Search
              </>
            )}
          </Button>
        </div>

        {tracks.length > 0 && (
          <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
            {tracks.map((t) => {
              const isPlaying = playingId === t.id;
              return (
                <div
                  key={t.id}
                  className="flex items-center gap-3 rounded-xl bg-white/15 p-2"
                >
                  <button
                    type="button"
                    onClick={() => playTrack(t)}
                    aria-label={isPlaying ? "Pause" : "Play"}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-foreground shadow-md transition-transform hover:scale-105 active:scale-95"
                  >
                    {isPlaying ? (
                      <Pause className="h-4 w-4" />
                    ) : (
                      <Play className="ml-0.5 h-4 w-4 fill-current" />
                    )}
                  </button>
                  {t.artwork && (
                    <img
                      src={t.artwork}
                      alt={t.title}
                      className="h-10 w-10 shrink-0 rounded-md object-cover"
                      loading="lazy"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{t.title}</p>
                    <p className="truncate text-[11px] opacity-90">
                      {t.artist}
                      {t.duration ? ` • ${Math.floor(t.duration / 60)}:${String(t.duration % 60).padStart(2, "0")}` : ""}
                    </p>
                  </div>
                </div>
              );
            })}
            <p className="pt-1 text-center text-[10px] opacity-80">Full tracks via Audius</p>
          </div>
        )}
      </div>
    </Card>
  );
};

export default QuickMusicGenerator;