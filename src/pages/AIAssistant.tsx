import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, Navigate } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import { Send, Sparkles, Users, Music, Store, Video, Bookmark, Calendar, Loader2, Play, Pause, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Msg = { role: "user" | "assistant"; content: string };

type SectionKey = "friends" | "music" | "marketplace" | "watch" | "saved" | "events";

const SECTIONS: Record<SectionKey, {
  title: string;
  tagline: string;
  icon: typeof Users;
  starters: string[];
  greeting: string;
}> = {
  friends: {
    title: "Friends",
    tagline: "Grow and nurture your circle",
    icon: Users,
    greeting: "Hey! I can help you find new friends, draft DMs, or plan something fun. What's on your mind?",
    starters: [
      "Suggest 5 people I might vibe with based on indie music + photography",
      "Write a friendly DM to reconnect with an old friend",
      "Plan a low-key Saturday hangout for 4 people",
      "Help me write a bio that attracts like-minded friends",
    ],
  },
  music: {
    title: "Music",
    tagline: "Discover, create, and learn",
    icon: Music,
    greeting: "Let's talk music. Want recommendations, a generation prompt, or a bit of theory?",
    starters: [
      "Recommend 5 gospel artists similar to Maverick City",
      "Build a hip-hop playlist for late-night coding",
      "Write an AI music prompt for chill afrobeat with sunset vibes",
      "Explain a ii–V–I progression in simple terms",
    ],
  },
  marketplace: {
    title: "Marketplace",
    tagline: "Buy smarter, sell faster",
    icon: Store,
    greeting: "I can write listings, suggest pricing, or help you negotiate. What are we selling or hunting for?",
    starters: [
      "Write a listing title and description for a used iPhone 13 in great condition",
      "What's a fair price for a 2019 MacBook Air M1 today?",
      "Spot red flags in this buyer message: 'I'll send extra via PayPal, ship to my cousin'",
      "Help me negotiate down on a $400 bike listed for $550",
    ],
  },
  watch: {
    title: "Watch",
    tagline: "Find your next obsession",
    icon: Video,
    greeting: "Tell me your mood and I'll find something to watch.",
    starters: [
      "Suggest 5 feel-good shows under 30 min/episode",
      "Movies like Everything Everywhere All At Once",
      "Best documentaries on music history",
      "Plan a 3-movie watch party for a rainy night",
    ],
  },
  saved: {
    title: "Saved",
    tagline: "Make your saves work for you",
    icon: Bookmark,
    greeting: "Drop in titles or topics you've saved and I'll organize, summarize, or turn them into actions.",
    starters: [
      "Suggest tags for: productivity, react hooks, sleep science, jazz piano",
      "Turn my saved articles on AI into a 5-bullet weekly digest outline",
      "Give me 3 follow-up actions for a saved post about cold emails",
      "Build me a Sunday review checklist for saved items",
    ],
  },
  events: {
    title: "Events",
    tagline: "Plan it, fill it, run it",
    icon: Calendar,
    greeting: "Planning something? I'll help with invites, agendas, and promo.",
    starters: [
      "Draft an invite for a rooftop birthday on Saturday at 7pm",
      "Build a 2-hour agenda for an indie music open mic",
      "Suggest 5 unique venues for a 30-person product launch",
      "Write a reminder DM 24h before an event",
    ],
  },
};

const isSection = (s: string | undefined): s is SectionKey =>
  !!s && s in SECTIONS;

type Track = {
  id: string;
  title: string;
  artist: string;
  artwork: string;
  preview: string;
  duration: number;
};

const GENRES = [
  "Gospel", "Hip-hop", "R&B", "Afrobeats", "Reggaeton",
  "Lo-fi", "Pop", "Rock", "EDM", "Jazz", "Classical", "Trap",
];

const MusicGenerator = () => {
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const run = async () => {
    const term = [genre, query.trim()].filter(Boolean).join(" ").trim();
    if (!term) return;
    setLoading(true);
    try {
      const url = `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(term)}&limit=24&app_name=plus`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Search failed");
      const data = await res.json();
      const list: Track[] = (data.data || [])
        .filter((r: any) => r.id && !r.is_delete)
        .map((r: any) => ({
          id: r.id,
          title: r.title,
          artist: r.user?.name || r.user?.handle || "Unknown",
          artwork: r.artwork?.["480x480"] || r.artwork?.["150x150"] || "",
          preview: `https://discoveryprovider.audius.co/v1/tracks/${r.id}/stream?app_name=plus`,
          duration: r.duration || 0,
        }));
      setTracks(list);
      if (list.length === 0) toast.info("No tracks found — try a different vibe");
    } catch (e: any) {
      toast.error(e.message || "Failed to load music");
    } finally {
      setLoading(false);
    }
  };

  const playTrack = (t: Track) => {
    if (playingId === t.id && audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setPlayingId(null);
      return;
    }
    audioRef.current?.pause();
    const a = new Audio(t.preview);
    audioRef.current = a;
    a.play().catch(() => toast.error("Couldn't play preview"));
    a.onended = () => setPlayingId(null);
    setPlayingId(t.id);
  };

  useEffect(() => () => { audioRef.current?.pause(); }, []);

  return (
    <div className="flex h-[calc(100vh-7rem)] flex-col">
      <Card className="mb-3 flex items-center gap-3 p-4">
        <span
          className="flex h-11 w-11 items-center justify-center rounded-2xl text-primary-foreground shadow-[var(--shadow-glow)]"
          style={{ backgroundImage: "var(--gradient-warm)" }}
        >
          <Music className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-bold">Music</h1>
          <p className="truncate text-xs text-muted-foreground">Generate real songs from any genre</p>
        </div>
      </Card>

      <Card className="mb-3 space-y-3 p-4">
        <div className="flex gap-2">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !loading) run(); }}
            placeholder="Song, artist, or vibe…"
            className="h-11 rounded-full"
          />
          <Button
            type="button"
            onClick={run}
            disabled={loading || (!genre && query.trim().length < 2)}
            className="h-11 rounded-full px-5"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            <span className="ml-1">Generate</span>
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {GENRES.map((g) => {
            const active = genre === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => setGenre(active ? null : g)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-all active:scale-95",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-foreground hover:bg-secondary/80",
                )}
              >
                {g}
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="flex-1 overflow-y-auto p-3">
        {tracks.length === 0 ? (
          <div className="grid h-full place-items-center text-center text-sm text-muted-foreground">
            <div>
              <Music className="mx-auto mb-2 h-8 w-8 opacity-50" />
              Pick a genre or type something, then hit Generate.
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {tracks.map((t) => {
              const isPlaying = playingId === t.id;
              return (
                <div
                  key={t.id}
                  className="flex items-center gap-3 rounded-xl border border-border bg-card p-2 transition-colors hover:bg-secondary/50"
                >
                  {t.artwork && (
                    <img
                      src={t.artwork}
                      alt={t.title}
                      className="h-14 w-14 shrink-0 rounded-md object-cover"
                      loading="lazy"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{t.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {t.artist}
                      {t.duration ? ` • ${Math.floor(t.duration / 60)}:${String(t.duration % 60).padStart(2, "0")}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => playTrack(t)}
                    aria-label={isPlaying ? "Pause" : "Play"}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-transform hover:scale-105 active:scale-95"
                  >
                    {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};

const AIAssistant = () => {
  const { section } = useParams<{ section: string }>();

  if (!isSection(section)) {
    return <Navigate to="/ai/friends" replace />;
  }

  if (section === "music") {
    return <MusicGenerator />;
  }

  const config = SECTIONS[section];
  const Icon = config.icon;

  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Reset on section change
  useEffect(() => {
    setMessages([]);
    setInput("");
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, [section]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, isStreaming]);

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isStreaming) return;

    const userMsg: Msg = { role: "user", content: trimmed };
    const next = [...messages, userMsg];
    setMessages(next);
    setInput("");
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    let assistantSoFar = "";
    const upsertAssistant = (chunk: string) => {
      assistantSoFar += chunk;
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last?.role === "assistant") {
          return prev.map((m, i) =>
            i === prev.length - 1 ? { ...m, content: assistantSoFar } : m,
          );
        }
        return [...prev, { role: "assistant", content: assistantSoFar }];
      });
    };

    try {
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-chat`;
      const resp = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ section, messages: next }),
        signal: controller.signal,
      });

      if (!resp.ok) {
        if (resp.status === 429) {
          toast.error("Too many requests. Try again in a moment.");
        } else if (resp.status === 402) {
          toast.error("AI credits exhausted. Add credits in Settings → Workspace → Usage.");
        } else {
          const txt = await resp.text().catch(() => "");
          toast.error(`AI error: ${txt || resp.statusText}`);
        }
        setMessages((prev) => prev.filter((_, i) => i !== prev.length - 1 || prev[i].role !== "assistant"));
        setIsStreaming(false);
        return;
      }
      if (!resp.body) throw new Error("No stream");

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let done = false;
      while (!done) {
        const { value, done: rDone } = await reader.read();
        if (rDone) break;
        buffer += decoder.decode(value, { stream: true });

        let idx: number;
        while ((idx = buffer.indexOf("\n")) !== -1) {
          let line = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (!line || line.startsWith(":")) continue;
          if (!line.startsWith("data: ")) continue;
          const json = line.slice(6).trim();
          if (json === "[DONE]") {
            done = true;
            break;
          }
          try {
            const parsed = JSON.parse(json);
            const delta = parsed.choices?.[0]?.delta?.content as string | undefined;
            if (delta) upsertAssistant(delta);
          } catch {
            buffer = line + "\n" + buffer;
            break;
          }
        }
      }
      // flush
      if (buffer.trim()) {
        for (let raw of buffer.split("\n")) {
          if (raw.endsWith("\r")) raw = raw.slice(0, -1);
          if (!raw.startsWith("data: ")) continue;
          const json = raw.slice(6).trim();
          if (json === "[DONE]") continue;
          try {
            const parsed = JSON.parse(json);
            const delta = parsed.choices?.[0]?.delta?.content as string | undefined;
            if (delta) upsertAssistant(delta);
          } catch { /* ignore */ }
        }
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        console.error(e);
        toast.error("Something went wrong streaming the response.");
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const showStarters = messages.length === 0;

  return (
    <div className="flex h-[calc(100vh-7rem)] flex-col">
      <Card className="mb-3 flex items-center gap-3 p-4">
        <span
          className="flex h-11 w-11 items-center justify-center rounded-2xl text-primary-foreground shadow-[var(--shadow-glow)]"
          style={{ backgroundImage: "var(--gradient-warm)" }}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-lg font-bold">
            {config.title}
            <Sparkles className="h-4 w-4 text-primary" />
          </h1>
          <p className="truncate text-xs text-muted-foreground">{config.tagline}</p>
        </div>
      </Card>

      <Card ref={scrollRef as never} className="flex-1 overflow-y-auto p-4">
        {showStarters ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-secondary/50 p-4 text-sm">
              {config.greeting}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {config.starters.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(s)}
                  className="rounded-xl border border-border bg-card p-3 text-left text-sm transition-all hover:border-primary/50 hover:bg-secondary active:scale-[0.98]"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((m, i) => (
              <div
                key={i}
                className={cn(
                  "flex w-full",
                  m.role === "user" ? "justify-end" : "justify-start",
                )}
              >
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-4 py-2 text-sm",
                    m.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-foreground",
                  )}
                >
                  {m.role === "assistant" ? (
                    <div className="prose prose-sm prose-invert max-w-none [&_p]:my-1 [&_ul]:my-1 [&_ol]:my-1 [&_li]:my-0.5">
                      <ReactMarkdown>{m.content || "…"}</ReactMarkdown>
                    </div>
                  ) : (
                    <span className="whitespace-pre-wrap">{m.content}</span>
                  )}
                </div>
              </div>
            ))}
            {isStreaming && messages[messages.length - 1]?.role === "user" && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl bg-secondary px-4 py-2 text-sm text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Thinking…
                </div>
              </div>
            )}
          </div>
        )}
      </Card>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="mt-3 flex items-end gap-2"
      >
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(input);
            }
          }}
          placeholder={`Ask ${config.title} anything…`}
          rows={1}
          className="min-h-[44px] resize-none rounded-2xl"
          disabled={isStreaming}
        />
        <Button
          type="submit"
          size="icon"
          className="h-11 w-11 rounded-full"
          disabled={isStreaming || !input.trim()}
          aria-label="Send"
        >
          {isStreaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </form>
    </div>
  );
};

export default AIAssistant;