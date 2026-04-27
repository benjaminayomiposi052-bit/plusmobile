import { useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Music, Loader2, Play, Pause, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const MAX = 300;

const STYLES: { key: string; label: string; hint: string }[] = [
  { key: "gospel", label: "Gospel", hint: "uplifting gospel choir with organ, soulful vocals, hand claps" },
  { key: "hiphop", label: "Hip-hop", hint: "boom-bap hip-hop beat with punchy drums, deep 808 bass, vinyl crackle" },
  { key: "trap", label: "Trap", hint: "modern trap beat with rolling hi-hats, hard 808s, dark synth" },
  { key: "rnb", label: "R&B", hint: "smooth R&B groove with mellow keys, slow swung drums, lush pads" },
  { key: "afrobeats", label: "Afrobeats", hint: "afrobeats rhythm with log drums, syncopated percussion, warm bass" },
  { key: "reggaeton", label: "Reggaeton", hint: "reggaeton dembow beat with catchy synth hook, latin percussion" },
  { key: "lofi", label: "Lo-fi", hint: "lo-fi hip-hop beat with soft piano, vinyl crackle, mellow drums" },
  { key: "pop", label: "Pop", hint: "bright pop production with catchy melody, punchy drums, sparkling synths" },
  { key: "rock", label: "Rock", hint: "energetic rock with driving electric guitars, live drums, big chorus" },
  { key: "edm", label: "EDM", hint: "festival EDM drop with powerful synths, four-on-the-floor kick, build-ups" },
  { key: "jazz", label: "Jazz", hint: "smooth jazz with upright bass, brushed drums, warm saxophone" },
  { key: "classical", label: "Classical", hint: "cinematic classical orchestra with strings, piano, emotional swell" },
];

const QuickMusicGenerator = () => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [duration, setDuration] = useState(20);
  const [style, setStyle] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [usedPrompt, setUsedPrompt] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const generate = async () => {
    const base = prompt.trim();
    const styleDef = STYLES.find((s) => s.key === style);
    const p = styleDef
      ? base
        ? `${styleDef.hint}. ${base}`
        : styleDef.hint
      : base;
    if (!p || p.length < 3) return;
    if (!user) {
      toast.error("Sign in to generate music");
      return;
    }
    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-music", {
        body: { prompt: p, duration_seconds: duration },
      });
      if (error) throw error;
      if (!data?.audio_url) throw new Error("No audio returned");
      setAudioUrl(data.audio_url as string);
      setUsedPrompt(p);
      toast.success("Track ready — hit play");
    } catch (e: any) {
      toast.error(e.message || "Failed to generate music");
    } finally {
      setGenerating(false);
    }
  };

  const togglePlay = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) a.play();
    else a.pause();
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
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="flex-1">
            <span className="block text-sm font-semibold">Generate a track</span>
            <span className="block text-xs text-muted-foreground">
              Type a vibe, get instant AI music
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
            <Sparkles className="h-4 w-4" />
            <span className="text-sm font-semibold">Quick music generator</span>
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
          value={prompt}
          onChange={(e) => setPrompt(e.target.value.slice(0, MAX))}
          placeholder={
            style
              ? "Add details (optional) — e.g. about love, hopeful mood…"
              : "e.g. dreamy lo-fi beat with soft piano and rain"
          }
          className="h-10 rounded-full border-0 bg-white/15 text-primary-foreground placeholder:text-primary-foreground/70 focus-visible:ring-1 focus-visible:ring-white/50"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !generating) generate();
          }}
        />

        <div>
          <p className="mb-1.5 text-xs opacity-90">Pick a style</p>
          <div className="flex flex-wrap gap-1.5">
            {STYLES.map((s) => {
              const active = style === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setStyle(active ? null : s.key)}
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

        <div className="flex items-center justify-between gap-2 text-sm">
          <label className="flex items-center gap-2">
            <span className="opacity-90">Length</span>
            <select
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="rounded-full bg-white/15 px-2 py-1 text-primary-foreground"
            >
              <option value={10} className="text-foreground">10s</option>
              <option value={20} className="text-foreground">20s</option>
              <option value={30} className="text-foreground">30s</option>
              <option value={45} className="text-foreground">45s</option>
              <option value={60} className="text-foreground">60s</option>
            </select>
          </label>
          <Button
            type="button"
            onClick={generate}
            disabled={generating || (!style && prompt.trim().length < 3)}
            className="rounded-full bg-white text-foreground hover:bg-white/90"
            size="sm"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Generating…
              </>
            ) : (
              <>
                <Music className="h-4 w-4" /> Generate
              </>
            )}
          </Button>
        </div>

        {audioUrl && (
          <div className="rounded-xl bg-white/15 p-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause" : "Play"}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-foreground shadow-md transition-transform hover:scale-105 active:scale-95"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="ml-0.5 h-4 w-4 fill-current" />
                )}
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">🎵 {usedPrompt}</p>
                <p className="text-[11px] opacity-90">Preview only — not posted</p>
              </div>
            </div>
            <audio
              ref={audioRef}
              src={audioUrl}
              preload="metadata"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              className="hidden"
            />
          </div>
        )}
      </div>
    </Card>
  );
};

export default QuickMusicGenerator;