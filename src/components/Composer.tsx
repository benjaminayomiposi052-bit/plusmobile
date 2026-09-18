import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Image as ImageIcon, Smile, Video, Music, X, Loader2, Search, Play, Pause, Sparkles, Film } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useRef } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Progress } from "@/components/ui/progress";

const FEELINGS: { emoji: string; label: string }[] = [
  { emoji: "😊", label: "happy" },
  { emoji: "🥰", label: "loved" },
  { emoji: "😢", label: "sad" },
  { emoji: "😎", label: "cool" },
  { emoji: "🔥", label: "excited" },
  { emoji: "😴", label: "tired" },
  { emoji: "🥳", label: "celebrating" },
  { emoji: "🤔", label: "thoughtful" },
  { emoji: "😇", label: "blessed" },
  { emoji: "😡", label: "angry" },
  { emoji: "😂", label: "laughing" },
  { emoji: "🙏", label: "grateful" },
];

const MAX = 500;
const MUSIC_PROMPT_MAX = 120;

type Track = {
  id: string;
  title: string;
  artist: string;
  artwork: string;
  preview: string;
};

interface ProfileLite {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

const initials = (name: string) =>
  name.split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase();

const Composer = ({ onPosted }: { onPosted?: () => void }) => {
  const { user } = useAuth();
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [profile, setProfile] = useState<ProfileLite | null>(null);
  const [musicMode, setMusicMode] = useState(false);
  const [musicPrompt, setMusicPrompt] = useState("");
  const [searching, setSearching] = useState(false);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioPromptUsed, setAudioPromptUsed] = useState<string | null>(null);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaKind, setMediaKind] = useState<"image" | "video" | null>(null);
  const [feeling, setFeeling] = useState<{ emoji: string; label: string } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const liveVideoElRef = useRef<HTMLVideoElement | null>(null);
  const liveRecorderRef = useRef<MediaRecorder | null>(null);
  const liveChunksRef = useRef<Blob[]>([]);
  const [liveOpen, setLiveOpen] = useState(false);
  const [liveRecording, setLiveRecording] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("username, display_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => setProfile(data as ProfileLite));
  }, [user]);

  const submit = async () => {
    if (!user) return;
    const trimmed = content.trim();
    if (!trimmed && !audioUrl && !mediaUrl) return;
    setSubmitting(true);
    const payload: {
      user_id: string;
      content: string | null;
      audio_url?: string;
      audio_prompt?: string;
      media_url?: string;
      media_kind?: string;
      feeling?: string;
    } = {
      user_id: user.id,
      content: trimmed || null,
    };
    if (mediaUrl) {
      payload.media_url = mediaUrl;
      payload.media_kind = mediaKind ?? "image";
    }
    if (feeling) payload.feeling = `${feeling.emoji} ${feeling.label}`;
    if (audioUrl) {
      payload.audio_url = audioUrl;
      if (audioPromptUsed) payload.audio_prompt = audioPromptUsed;
    }
    const { error } = await supabase.from("posts").insert(payload);
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setContent("");
    setAudioUrl(null);
    setAudioPromptUsed(null);
    setMusicPrompt("");
    setMusicMode(false);
    setTracks([]);
    setMediaUrl(null);
    setMediaKind(null);
    setFeeling(null);
    onPosted?.();
  };

  const searchMusic = async () => {
    const term = musicPrompt.trim();
    if (term.length < 2) return;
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
        }));
      setTracks(list);
      if (list.length === 0) toast.info("No results — try another search");
    } catch (e: any) {
      toast.error(e.message || "Failed to search music");
    } finally {
      setSearching(false);
    }
  };

  const togglePreview = (t: Track) => {
    if (playingId === t.id && previewAudioRef.current && !previewAudioRef.current.paused) {
      previewAudioRef.current.pause();
      setPlayingId(null);
      return;
    }
    if (previewAudioRef.current) previewAudioRef.current.pause();
    const a = new Audio(t.preview);
    previewAudioRef.current = a;
    a.play().catch(() => toast.error("Couldn't play preview"));
    a.onended = () => setPlayingId(null);
    setPlayingId(t.id);
  };

  const attachTrack = (t: Track) => {
    if (previewAudioRef.current) previewAudioRef.current.pause();
    setPlayingId(null);
    setAudioUrl(t.preview);
    setAudioPromptUsed(`${t.title} — ${t.artist}`);
    toast.success("Track attached!");
  };

  const generateMusic = async () => {
    const prompt = musicPrompt.trim();
    if (prompt.length < 3) {
      toast.error("Describe the music (at least 3 chars)");
      return;
    }
    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-music", {
        body: { prompt, duration_seconds: 25 },
      });
      if (error) throw error;
      if (!data?.audio_url) throw new Error("No audio returned");
      setAudioUrl(data.audio_url);
      setAudioPromptUsed(prompt);
      toast.success("Music generated!");
    } catch (e: any) {
      toast.error(e.message || "Music generation failed");
    } finally {
      setGenerating(false);
    }
  };

  const removeAudio = () => {
    setAudioUrl(null);
    setAudioPromptUsed(null);
  };

  const handleFilePick = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: "image" | "video",
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;
    const maxBytes = kind === "video" ? 200 * 1024 * 1024 : 25 * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error(`File too large (max ${kind === "video" ? "200MB" : "25MB"})`);
      return;
    }
    const ext = file.name.split(".").pop() || (kind === "video" ? "mp4" : "jpg");
    const path = `${user.id}/${Date.now()}.${ext}`;
    const bucket = kind === "video" ? "story-videos" : "post-audio";

    // Show local preview immediately for instant feedback
    const localUrl = URL.createObjectURL(file);
    setMediaUrl(localUrl);
    setMediaKind(kind);
    setUploading(true);
    setUploadProgress(10);

    // Simulated progress ticker (Supabase JS doesn't expose true progress)
    const ticker = setInterval(() => {
      setUploadProgress((p) => (p < 85 ? p + Math.random() * 8 : p));
    }, 400);

    const { error: upErr } = await supabase.storage.from(bucket).upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
    clearInterval(ticker);
    if (upErr) {
      setUploading(false);
      setUploadProgress(0);
      setMediaUrl(null);
      setMediaKind(null);
      URL.revokeObjectURL(localUrl);
      toast.error(upErr.message);
      return;
    }
    setUploadProgress(95);
    const { data: signed } = await supabase.storage.from(bucket).createSignedUrl(path, 60 * 60 * 24 * 365);
    if (!signed?.signedUrl) {
      setUploading(false);
      setUploadProgress(0);
      toast.error("Couldn't read uploaded file");
      return;
    }
    URL.revokeObjectURL(localUrl);
    setMediaUrl(signed.signedUrl);
    setMediaKind(kind);
    setUploadProgress(100);
    setTimeout(() => { setUploading(false); setUploadProgress(0); }, 400);
    toast.success(`${kind === "video" ? "Video" : "Photo"} ready to post`);
  };

  const uploadVideoBlob = async (file: File) => {
    if (!user) return;
    const path = `${user.id}/${Date.now()}.webm`;
    const bucket = "story-videos";
    const localUrl = URL.createObjectURL(file);
    setMediaUrl(localUrl);
    setMediaKind("video");
    setUploading(true);
    setUploadProgress(10);
    const ticker = setInterval(() => {
      setUploadProgress((p) => (p < 85 ? p + Math.random() * 8 : p));
    }, 400);
    const { error: upErr } = await supabase.storage.from(bucket).upload(path, file, {
      contentType: file.type || "video/webm",
      upsert: false,
    });
    clearInterval(ticker);
    if (upErr) {
      setUploading(false); setUploadProgress(0); setMediaUrl(null); setMediaKind(null);
      URL.revokeObjectURL(localUrl);
      toast.error(upErr.message);
      return;
    }
    setUploadProgress(95);
    const { data: signed } = await supabase.storage.from(bucket).createSignedUrl(path, 60 * 60 * 24 * 365);
    if (!signed?.signedUrl) {
      setUploading(false); setUploadProgress(0);
      toast.error("Couldn't read uploaded video");
      return;
    }
    URL.revokeObjectURL(localUrl);
    setMediaUrl(signed.signedUrl);
    setUploadProgress(100);
    setTimeout(() => { setUploading(false); setUploadProgress(0); }, 400);
    toast.success("Live video ready to post");
  };

  const stopLiveStream = () => {
    liveStreamRef.current?.getTracks().forEach((t) => t.stop());
    liveStreamRef.current = null;
  };

  const openLiveCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error("Live camera not supported on this device");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });
      liveStreamRef.current = stream;
      setLiveOpen(true);
      setTimeout(() => {
        if (liveVideoElRef.current) {
          liveVideoElRef.current.srcObject = stream;
          liveVideoElRef.current.play().catch(() => {});
        }
      }, 50);
    } catch (e: any) {
      toast.error(e?.message || "Camera access denied");
    }
  };

  const startLiveRecording = () => {
    const stream = liveStreamRef.current;
    if (!stream) return;
    liveChunksRef.current = [];
    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
      ? "video/webm;codecs=vp9,opus"
      : MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
      ? "video/webm;codecs=vp8,opus"
      : "video/webm";
    const rec = new MediaRecorder(stream, { mimeType: mime });
    rec.ondataavailable = (ev) => { if (ev.data.size > 0) liveChunksRef.current.push(ev.data); };
    rec.onstop = async () => {
      const blob = new Blob(liveChunksRef.current, { type: mime });
      const file = new File([blob], `live-${Date.now()}.webm`, { type: mime });
      stopLiveStream();
      setLiveOpen(false);
      setLiveRecording(false);
      await uploadVideoBlob(file);
    };
    liveRecorderRef.current = rec;
    rec.start();
    setLiveRecording(true);
  };

  const stopLiveRecording = () => {
    liveRecorderRef.current?.stop();
  };

  const cancelLive = () => {
    try { liveRecorderRef.current?.stop(); } catch {}
    stopLiveStream();
    setLiveRecording(false);
    setLiveOpen(false);
  };

  const name = profile?.display_name || profile?.username || "You";

  return (
    <Card id="composer" className="border-x-0 p-3 shadow-[var(--shadow-card)] sm:border-x sm:p-4">
      <div className="flex gap-3">
        <Avatar className="h-10 w-10 shrink-0">
          {profile?.avatar_url && <AvatarImage src={profile.avatar_url} />}
          <AvatarFallback className="bg-primary text-primary-foreground">
            {initials(name)}
          </AvatarFallback>
        </Avatar>
        <Textarea
          value={content}
          onChange={(e) => setContent(e.target.value.slice(0, MAX))}
          placeholder={
            audioUrl
              ? "Add a caption for your track…"
              : `What's on your mind, ${name.split(" ")[0]}?`
          }
          className="min-h-[48px] flex-1 resize-none rounded-full border-0 bg-secondary px-4 py-3 text-sm focus-visible:ring-1 sm:min-h-[60px] sm:rounded-2xl sm:text-base"
        />
      </div>

      {mediaUrl && (
        <div className="mt-3 relative overflow-hidden rounded-2xl bg-secondary">
          {mediaKind === "video" ? (
            <video
              src={mediaUrl}
              controls
              playsInline
              preload="metadata"
              className="w-full max-h-[480px] object-contain bg-black"
            />
          ) : (
            <img src={mediaUrl} alt="attachment" className="w-full max-h-[420px] object-contain" />
          )}
          {uploading && (
            <div className="absolute inset-x-0 bottom-0 space-y-1 bg-gradient-to-t from-black/80 to-transparent p-3 text-primary-foreground">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Uploading {mediaKind === "video" ? "video" : "photo"}…
                </span>
                <span>{Math.round(uploadProgress)}%</span>
              </div>
              <Progress value={uploadProgress} className="h-1.5 bg-white/20" />
            </div>
          )}
          <Button
            type="button"
            variant="secondary"
            size="icon"
            onClick={() => { setMediaUrl(null); setMediaKind(null); setUploading(false); setUploadProgress(0); }}
            className="absolute right-2 top-2 h-7 w-7 rounded-full"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      {feeling && (
        <div className="mt-3 flex w-fit items-center gap-2 rounded-full bg-secondary px-3 py-1.5 text-sm">
          <span className="text-lg">{feeling.emoji}</span>
          <span className="text-muted-foreground">
            is feeling <span className="font-medium text-foreground">{feeling.label}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeeling(null)}
            className="ml-1 rounded-full p-0.5 hover:bg-muted"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {(musicMode || audioUrl) && (
        <div
          className="mt-3 rounded-2xl p-4"
          style={{ backgroundImage: "var(--gradient-warm)" }}
        >
          {audioUrl ? (
            <div className="space-y-2 text-primary-foreground">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium">🎵 {audioPromptUsed}</p>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={removeAudio}
                  className="h-7 w-7 shrink-0 rounded-full text-primary-foreground hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <audio controls src={audioUrl} className="w-full" />
            </div>
          ) : (
            <div className="space-y-2 text-primary-foreground">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">Find a song</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setMusicMode(false)}
                  disabled={searching}
                  className="h-7 w-7 rounded-full text-primary-foreground hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <Input
                value={musicPrompt}
                onChange={(e) => setMusicPrompt(e.target.value.slice(0, MUSIC_PROMPT_MAX))}
                placeholder="Search a song or describe music to generate…"
                className="h-10 rounded-full border-0 bg-white/15 text-primary-foreground placeholder:text-primary-foreground/70 focus-visible:ring-1 focus-visible:ring-white/50"
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); searchMusic(); } }}
              />
              <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
                <Button
                  type="button"
                  onClick={generateMusic}
                  disabled={generating || searching || musicPrompt.trim().length < 3}
                  className="rounded-full border border-white/40 bg-white/20 text-primary-foreground hover:bg-white/30"
                  size="sm"
                >
                  {generating ? (
                    <><Loader2 className="h-4 w-4 animate-spin" /> Generating…</>
                  ) : (
                    <><Sparkles className="h-4 w-4" /> Generate AI</>
                  )}
                </Button>
                <Button
                  type="button"
                  onClick={searchMusic}
                  disabled={searching || generating || musicPrompt.trim().length < 2}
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
                <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                  {tracks.map((t) => {
                    const isPlaying = playingId === t.id;
                    return (
                      <div key={t.id} className="flex items-center gap-2 rounded-xl bg-white/15 p-2">
                        <button
                          type="button"
                          onClick={() => togglePreview(t)}
                          aria-label={isPlaying ? "Pause" : "Play"}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-foreground"
                        >
                          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
                        </button>
                        {t.artwork && <img src={t.artwork} alt="" className="h-9 w-9 shrink-0 rounded-md object-cover" loading="lazy" />}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{t.title}</p>
                          <p className="truncate text-[11px] opacity-90">{t.artist}</p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => attachTrack(t)}
                          className="h-8 shrink-0 rounded-full bg-white text-foreground hover:bg-white/90"
                        >
                          Attach
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-1">
          <input
            ref={videoInputRef}
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => handleFilePick(e, "video")}
          />
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleFilePick(e, "image")}
          />
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={() => videoInputRef.current?.click()}
            disabled={uploading}
            className="text-muted-foreground hover:text-foreground"
          >
            <Film className="h-5 w-5 text-[hsl(280_70%_55%)]" />
            <span className="hidden sm:inline">Video</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={openLiveCamera}
            disabled={uploading}
            className="text-muted-foreground hover:text-foreground"
          >
            <Video className="h-5 w-5 text-destructive" />
            <span className="hidden sm:inline">Live</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={() => photoInputRef.current?.click()}
            disabled={uploading}
            className="text-muted-foreground hover:text-foreground"
          >
            <ImageIcon className="h-5 w-5 text-[hsl(140_60%_45%)]" />
            <span className="hidden sm:inline">Photo</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={() => setMusicMode((m) => !m)}
            disabled={!!audioUrl}
            className="text-muted-foreground hover:text-foreground"
          >
            <Music className="h-5 w-5 text-primary" />
            <span className="hidden sm:inline">Music</span>
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="sm" type="button" className="text-muted-foreground hover:text-foreground">
                <Smile className="h-5 w-5 text-[hsl(45_95%_55%)]" />
                <span className="hidden sm:inline">Feeling</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-2">
              <p className="px-2 pb-2 text-xs font-medium text-muted-foreground">How are you feeling?</p>
              <div className="grid grid-cols-3 gap-1">
                {FEELINGS.map((f) => (
                  <button
                    key={f.label}
                    type="button"
                    onClick={() => setFeeling(f)}
                    className={`flex flex-col items-center gap-0.5 rounded-lg p-2 text-xs hover:bg-secondary ${feeling?.label === f.label ? "bg-secondary" : ""}`}
                  >
                    <span className="text-xl">{f.emoji}</span>
                    <span className="capitalize">{f.label}</span>
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        </div>
        <div className="flex items-center gap-3">
          <span className={`text-xs ${content.length > MAX - 50 ? "text-destructive" : "text-muted-foreground"}`}>
            {content.length}/{MAX}
          </span>
          <Button
            onClick={submit}
            disabled={(!content.trim() && !audioUrl && !mediaUrl) || submitting || searching || uploading}
            size="sm"
            className="rounded-full px-5"
          >
            {submitting ? "Posting..." : uploading ? "Uploading..." : "Post"}
          </Button>
        </div>
      </div>

      {liveOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/95">
          <div className="flex items-center justify-between p-3 text-primary-foreground">
            <span className="text-sm font-medium">
              {liveRecording ? "● Recording…" : "Live camera"}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={cancelLive}
              className="h-8 w-8 rounded-full text-primary-foreground hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
          <div className="flex flex-1 items-center justify-center overflow-hidden">
            <video
              ref={liveVideoElRef}
              autoPlay
              playsInline
              muted
              className="max-h-full max-w-full object-contain"
            />
          </div>
          <div className="flex items-center justify-center gap-3 p-4">
            {!liveRecording ? (
              <Button
                type="button"
                onClick={startLiveRecording}
                className="rounded-full bg-destructive px-6 hover:bg-destructive/90"
              >
                Start recording
              </Button>
            ) : (
              <Button
                type="button"
                onClick={stopLiveRecording}
                className="rounded-full bg-white px-6 text-foreground hover:bg-white/90"
              >
                Stop & use
              </Button>
            )}
          </div>
        </div>
      )}
    </Card>
  );
};

export default Composer;