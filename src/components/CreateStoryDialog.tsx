import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Loader2, Music, Type, Send, Video, Square, Circle, RotateCcw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const STORY_BG: Record<string, string> = {
  warm: "var(--gradient-warm)",
  primary: "var(--gradient-primary)",
  ocean: "linear-gradient(135deg, hsl(220 80% 45%), hsl(190 90% 55%))",
  forest: "linear-gradient(135deg, hsl(160 70% 30%), hsl(120 60% 50%))",
  candy: "linear-gradient(135deg, hsl(320 90% 65%), hsl(20 95% 65%))",
  noir: "linear-gradient(135deg, hsl(252 25% 10%), hsl(252 30% 25%))",
};

const TEXT_MAX = 200;
const PROMPT_MAX = 200;
const VIDEO_MAX_SECONDS = 30;

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

const CreateStoryDialog = ({ open, onOpenChange }: Props) => {
  const { user } = useAuth();
  const [tab, setTab] = useState<"text" | "music" | "video">("text");
  const [text, setText] = useState("");
  const [bg, setBg] = useState("warm");
  const [prompt, setPrompt] = useState("");
  const [duration, setDuration] = useState(15);
  const [generating, setGenerating] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [usedPrompt, setUsedPrompt] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);

  // Video state
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const playbackVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraReady(false);
  };

  const startCamera = async (mode: "user" | "environment" = facingMode) => {
    try {
      stopStream();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode, width: { ideal: 720 }, height: { ideal: 1280 } },
        audio: true,
      });
      streamRef.current = stream;
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
        await videoPreviewRef.current.play().catch(() => {});
      }
      setCameraReady(true);
    } catch (e: any) {
      toast.error(e.message || "Could not access camera");
    }
  };

  const flipCamera = async () => {
    const next = facingMode === "user" ? "environment" : "user";
    setFacingMode(next);
    await startCamera(next);
  };

  const startRecording = () => {
    if (!streamRef.current) return;
    const mime =
      ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"]
        .find((m) => (window as any).MediaRecorder?.isTypeSupported?.(m)) || "";
    chunksRef.current = [];
    const recorder = new MediaRecorder(streamRef.current, mime ? { mimeType: mime } : undefined);
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const type = recorder.mimeType || "video/webm";
      const blob = new Blob(chunksRef.current, { type });
      const url = URL.createObjectURL(blob);
      setVideoBlob(blob);
      setVideoUrl(url);
      stopStream();
    };
    recorder.start();
    mediaRecorderRef.current = recorder;
    setRecording(true);
    setRecordSeconds(0);
    recordTimerRef.current = window.setInterval(() => {
      setRecordSeconds((s) => {
        const next = s + 1;
        if (next >= VIDEO_MAX_SECONDS) stopRecording();
        return next;
      });
    }, 1000);
  };

  const stopRecording = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    setRecording(false);
    const r = mediaRecorderRef.current;
    if (r && r.state !== "inactive") r.stop();
  };

  const discardVideo = async () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoBlob(null);
    setVideoUrl(null);
    setRecordSeconds(0);
    await startCamera();
  };

  // Tab change side effects
  useEffect(() => {
    if (!open) return;
    if (tab === "video" && !videoBlob) {
      startCamera();
    } else {
      stopStream();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, open]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopStream();
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reset = () => {
    setText("");
    setPrompt("");
    setAudioUrl(null);
    setUsedPrompt(null);
    setBg("warm");
    setTab("text");
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoBlob(null);
    setVideoUrl(null);
    setRecordSeconds(0);
    stopStream();
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
  };

  const generateMusic = async () => {
    const p = prompt.trim();
    if (p.length < 3) return;
    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-music", {
        body: { prompt: p, duration_seconds: duration },
      });
      if (error) throw error;
      if (!data?.audio_url) throw new Error("No audio returned");
      setAudioUrl(data.audio_url as string);
      setUsedPrompt(p);
      toast.success("Track ready! Share it as a story.");
    } catch (e: any) {
      toast.error(e.message || "Failed to generate music");
    } finally {
      setGenerating(false);
    }
  };

  const post = async () => {
    if (!user) return;
    if (tab === "text" && !text.trim()) return;
    if (tab === "music" && !audioUrl) return;
    if (tab === "video" && !videoBlob) return;
    setPosting(true);

    let payload: any;
    if (tab === "text") {
      payload = {
        user_id: user.id,
        kind: "text" as const,
        text_content: text.trim().slice(0, TEXT_MAX),
        background: bg,
      };
    } else if (tab === "music") {
      payload = {
        user_id: user.id,
        kind: "music" as const,
        audio_url: audioUrl!,
        audio_prompt: usedPrompt,
        background: bg,
      };
    } else {
      // Upload video to storage first
      const ext = (videoBlob!.type.includes("mp4") ? "mp4" : "webm");
      const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("story-videos")
        .upload(path, videoBlob!, { contentType: videoBlob!.type, upsert: false });
      if (upErr) {
        setPosting(false);
        toast.error(upErr.message);
        return;
      }
      const { data: signed, error: signErr } = await supabase.storage
        .from("story-videos")
        .createSignedUrl(path, 60 * 60 * 24 * 365);
      if (signErr || !signed?.signedUrl) {
        setPosting(false);
        toast.error(signErr?.message || "Could not prepare video");
        return;
      }
      payload = {
        user_id: user.id,
        kind: "video" as const,
        video_url: signed.signedUrl,
        background: bg,
      };
    }

    const { error } = await supabase.from("stories").insert(payload);
    setPosting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Story posted! Visible for 24h.");
    reset();
    onOpenChange(false);
  };

  const previewText =
    tab === "text"
      ? text || "Your story preview…"
      : tab === "music"
      ? usedPrompt
        ? `🎵 ${usedPrompt}`
        : "🎵 Describe a track to generate"
      : videoBlob
      ? "🎥 Your clip is ready"
      : recording
      ? `● Recording ${recordSeconds}s`
      : "🎥 Tap record to capture a moment";

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) reset(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Create a story</DialogTitle>
        </DialogHeader>

        {/* Preview */}
        <div
          className="relative mx-auto flex h-56 w-full items-center justify-center overflow-hidden rounded-2xl p-6 text-center text-primary-foreground shadow-[var(--shadow-glow)]"
          style={{ backgroundImage: STORY_BG[bg] }}
        >
          <p className="line-clamp-6 break-words text-lg font-semibold drop-shadow">
            {previewText}
          </p>
        </div>

        {/* Background swatches */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Background</span>
          {Object.keys(STORY_BG).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setBg(key)}
              aria-label={key}
              className={cn(
                "h-7 w-7 rounded-full border-2 transition-transform",
                bg === key ? "scale-110 border-foreground" : "border-transparent",
              )}
              style={{ backgroundImage: STORY_BG[key] }}
            />
          ))}
        </div>

        <Tabs value={tab} onValueChange={(v) => setTab(v as "text" | "music" | "video")}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="text">
              <Type className="h-4 w-4" /> Text
            </TabsTrigger>
            <TabsTrigger value="music">
              <Music className="h-4 w-4" /> Music
            </TabsTrigger>
            <TabsTrigger value="video">
              <Video className="h-4 w-4" /> Live
            </TabsTrigger>
          </TabsList>

          <TabsContent value="text" className="mt-3 space-y-2">
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, TEXT_MAX))}
              placeholder="What's happening right now?"
              className="min-h-[90px] resize-none rounded-xl"
            />
            <div className="text-right text-xs text-muted-foreground">
              {text.length}/{TEXT_MAX}
            </div>
          </TabsContent>

          <TabsContent value="music" className="mt-3 space-y-2">
            {audioUrl ? (
              <div className="space-y-2 rounded-xl border border-border p-3">
                <div className="text-sm">🎵 {usedPrompt}</div>
                <audio controls src={audioUrl} className="w-full" />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setAudioUrl(null);
                    setUsedPrompt(null);
                  }}
                >
                  Generate a different track
                </Button>
              </div>
            ) : (
              <>
                <Input
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value.slice(0, PROMPT_MAX))}
                  placeholder="e.g. dreamy synthwave with warm pads"
                  className="h-11 rounded-xl"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-sm text-muted-foreground">
                    Length
                    <select
                      value={duration}
                      onChange={(e) => setDuration(Number(e.target.value))}
                      className="rounded-full bg-secondary px-2 py-1 text-foreground"
                    >
                      {[10, 15, 20, 30].map((d) => (
                        <option key={d} value={d}>{d}s</option>
                      ))}
                    </select>
                  </label>
                  <Button
                    onClick={generateMusic}
                    disabled={generating || prompt.trim().length < 3}
                    className="rounded-full"
                    size="sm"
                  >
                    {generating ? (
                      <><Loader2 className="h-4 w-4 animate-spin" /> Generating…</>
                    ) : (
                      <><Music className="h-4 w-4" /> Generate</>
                    )}
                  </Button>
                </div>
              </>
            )}
          </TabsContent>

          <TabsContent value="video" className="mt-3 space-y-2">
            <div className="relative aspect-[9/16] max-h-[360px] w-full overflow-hidden rounded-xl bg-black">
              {videoUrl ? (
                <video
                  ref={playbackVideoRef}
                  src={videoUrl}
                  controls
                  playsInline
                  className="h-full w-full object-cover"
                />
              ) : (
                <video
                  ref={videoPreviewRef}
                  muted
                  autoPlay
                  playsInline
                  className={cn(
                    "h-full w-full object-cover",
                    facingMode === "user" && "scale-x-[-1]",
                  )}
                />
              )}

              {/* Recording badge */}
              {recording && (
                <div className="absolute left-2 top-2 flex items-center gap-1.5 rounded-full bg-red-500/90 px-2.5 py-1 text-xs font-semibold text-white">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                  REC {recordSeconds}s
                </div>
              )}

              {/* Flip camera */}
              {!videoUrl && cameraReady && !recording && (
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  onClick={flipCamera}
                  className="absolute right-2 top-2 h-8 w-8 rounded-full bg-black/50 text-white hover:bg-black/70"
                  aria-label="Flip camera"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              )}

              {/* Camera not ready overlay */}
              {!cameraReady && !videoUrl && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-white/80">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Requesting camera…
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                Up to {VIDEO_MAX_SECONDS}s · uses your camera & mic
              </p>
              {videoUrl ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={discardVideo}
                  className="rounded-full"
                >
                  Retake
                </Button>
              ) : recording ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={stopRecording}
                  className="rounded-full bg-red-500 text-white hover:bg-red-600"
                >
                  <Square className="h-4 w-4 fill-current" /> Stop
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  onClick={startRecording}
                  disabled={!cameraReady}
                  className="rounded-full bg-red-500 text-white hover:bg-red-600"
                >
                  <Circle className="h-4 w-4 fill-current" /> Record
                </Button>
              )}
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={posting}>
            Cancel
          </Button>
          <Button
            onClick={post}
            disabled={
              posting ||
              generating ||
              recording ||
              (tab === "text" && !text.trim()) ||
              (tab === "music" && !audioUrl) ||
              (tab === "video" && !videoBlob)
            }
            className="rounded-full px-5"
          >
            <Send className="h-4 w-4" /> Share story
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CreateStoryDialog;