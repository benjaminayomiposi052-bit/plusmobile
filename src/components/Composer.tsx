import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Image as ImageIcon, Smile, Video, Music, X, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";

const MAX = 500;
const MUSIC_PROMPT_MAX = 300;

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
  const [duration, setDuration] = useState(20);
  const [generating, setGenerating] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioPromptUsed, setAudioPromptUsed] = useState<string | null>(null);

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
    if (!trimmed && !audioUrl) return;
    setSubmitting(true);
    const payload: {
      user_id: string;
      content: string | null;
      audio_url?: string;
      audio_prompt?: string;
    } = {
      user_id: user.id,
      content: trimmed ? trimmed : null,
    };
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
    onPosted?.();
  };

  const generateMusic = async () => {
    const prompt = musicPrompt.trim();
    if (!prompt) return;
    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-music", {
        body: { prompt, duration_seconds: duration },
      });
      if (error) throw error;
      if (!data?.audio_url) throw new Error("No audio returned");
      setAudioUrl(data.audio_url as string);
      setAudioPromptUsed(prompt);
      toast.success("Track ready! Add a caption and post it.");
    } catch (e: any) {
      toast.error(e.message || "Failed to generate music");
    } finally {
      setGenerating(false);
    }
  };

  const removeAudio = () => {
    setAudioUrl(null);
    setAudioPromptUsed(null);
  };

  const name = profile?.display_name || profile?.username || "You";

  return (
    <Card className="p-4 shadow-[var(--shadow-card)]">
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
          className="min-h-[60px] flex-1 resize-none rounded-2xl border-0 bg-secondary px-4 py-2.5 text-base focus-visible:ring-1"
        />
      </div>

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
                <span className="text-sm font-semibold">Generate a track</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setMusicMode(false)}
                  disabled={generating}
                  className="h-7 w-7 rounded-full text-primary-foreground hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <Input
                value={musicPrompt}
                onChange={(e) => setMusicPrompt(e.target.value.slice(0, MUSIC_PROMPT_MAX))}
                placeholder="e.g. dreamy lo-fi beat with soft piano and rain"
                className="h-10 rounded-full border-0 bg-white/15 text-primary-foreground placeholder:text-primary-foreground/70 focus-visible:ring-1 focus-visible:ring-white/50"
              />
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
                  onClick={generateMusic}
                  disabled={generating || musicPrompt.trim().length < 3}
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
            </div>
          )}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-1">
          <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
            <Video className="h-5 w-5 text-destructive" />
            <span className="hidden sm:inline">Live video</span>
          </Button>
          <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
            <ImageIcon className="h-5 w-5 text-[hsl(140_60%_45%)]" />
            <span className="hidden sm:inline">Photo</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setMusicMode((m) => !m)}
            disabled={!!audioUrl}
            className="text-muted-foreground hover:text-foreground"
          >
            <Music className="h-5 w-5 text-primary" />
            <span className="hidden sm:inline">Music</span>
          </Button>
          <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
            <Smile className="h-5 w-5 text-[hsl(45_95%_55%)]" />
            <span className="hidden sm:inline">Feeling</span>
          </Button>
        </div>
        <div className="flex items-center gap-3">
          <span className={`text-xs ${content.length > MAX - 50 ? "text-destructive" : "text-muted-foreground"}`}>
            {content.length}/{MAX}
          </span>
          <Button
            onClick={submit}
            disabled={(!content.trim() && !audioUrl) || submitting || generating}
            size="sm"
            className="rounded-full px-5"
          >
            {submitting ? "Posting..." : "Post"}
          </Button>
        </div>
      </div>
    </Card>
  );
};

export default Composer;