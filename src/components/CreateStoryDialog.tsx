import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Loader2, Music, Type, Send } from "lucide-react";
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

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

const CreateStoryDialog = ({ open, onOpenChange }: Props) => {
  const { user } = useAuth();
  const [tab, setTab] = useState<"text" | "music">("text");
  const [text, setText] = useState("");
  const [bg, setBg] = useState("warm");
  const [prompt, setPrompt] = useState("");
  const [duration, setDuration] = useState(15);
  const [generating, setGenerating] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [usedPrompt, setUsedPrompt] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);

  const reset = () => {
    setText("");
    setPrompt("");
    setAudioUrl(null);
    setUsedPrompt(null);
    setBg("warm");
    setTab("text");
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
    setPosting(true);
    const payload =
      tab === "text"
        ? {
            user_id: user.id,
            kind: "text" as const,
            text_content: text.trim().slice(0, TEXT_MAX),
            background: bg,
          }
        : {
            user_id: user.id,
            kind: "music" as const,
            audio_url: audioUrl!,
            audio_prompt: usedPrompt,
            background: bg,
          };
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
      : usedPrompt
      ? `🎵 ${usedPrompt}`
      : "🎵 Describe a track to generate";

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

        <Tabs value={tab} onValueChange={(v) => setTab(v as "text" | "music")}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="text">
              <Type className="h-4 w-4" /> Text
            </TabsTrigger>
            <TabsTrigger value="music">
              <Music className="h-4 w-4" /> Music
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
              (tab === "text" && !text.trim()) ||
              (tab === "music" && !audioUrl)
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