import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Trash2, X, Headphones, Video as VideoIcon } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { STORY_BG } from "./CreateStoryDialog";

export interface StoryAuthor {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

export interface StoryItem {
  id: string;
  user_id: string;
  kind: "text" | "music" | "video";
  text_content: string | null;
  background: string;
  audio_url: string | null;
  audio_prompt: string | null;
  video_url?: string | null;
  created_at: string;
}

export interface StoryGroup {
  author: StoryAuthor;
  stories: StoryItem[];
}

const initials = (name: string) =>
  name.split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase();

const TEXT_DURATION = 5000;

const getOwnedStoryVideoPath = (videoUrl: string, userId: string) => {
  try {
    const pathname = new URL(videoUrl).pathname;
    const marker = "/storage/v1/object/sign/story-videos/";
    const markerIndex = pathname.indexOf(marker);
    if (markerIndex < 0) return null;

    const path = decodeURIComponent(pathname.slice(markerIndex + marker.length));
    const segments = path.split("/");
    if (
      segments[0] !== userId ||
      segments.length < 2 ||
      segments.some((segment) => !segment || segment === "." || segment === "..")
    ) {
      return null;
    }
    return path;
  } catch {
    return null;
  }
};

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  groups: StoryGroup[];
  startGroupIndex: number;
  onStoryDeleted?: (storyId: string) => void;
}

const StoryViewer = ({ open, onOpenChange, groups, startGroupIndex, onStoryDeleted }: Props) => {
  const { user } = useAuth();
  const [groupIdx, setGroupIdx] = useState(startGroupIndex);
  const [storyIdx, setStoryIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const rafRef = useRef<number | undefined>(undefined);
  const startRef = useRef<number>(0);

  useEffect(() => {
    if (open) {
      setGroupIdx(startGroupIndex);
      setStoryIdx(0);
    }
  }, [open, startGroupIndex]);

  const group = groups[groupIdx];
  const story = group?.stories[storyIdx];

  const next = () => {
    if (!group) return;
    if (storyIdx < group.stories.length - 1) {
      setStoryIdx(storyIdx + 1);
    } else if (groupIdx < groups.length - 1) {
      setGroupIdx(groupIdx + 1);
      setStoryIdx(0);
    } else {
      onOpenChange(false);
    }
  };

  const prev = () => {
    if (storyIdx > 0) {
      setStoryIdx(storyIdx - 1);
    } else if (groupIdx > 0) {
      setGroupIdx(groupIdx - 1);
      setStoryIdx(0);
    }
  };

  // Auto-advance
  useEffect(() => {
    if (!open || !story) return;
    setProgress(0);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    if (story.kind === "text") {
      startRef.current = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - startRef.current) / TEXT_DURATION);
        setProgress(p);
        if (p >= 1) next();
        else rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } else if (story.kind === "music") {
      // music: try autoplay; progress comes from audio events
      const a = audioRef.current;
      if (a) {
        a.currentTime = 0;
        a.play().catch(() => {/* autoplay blocked; user will tap */});
      }
    } else {
      // video: progress comes from <video> events
      const v = videoRef.current;
      if (v) {
        v.currentTime = 0;
        v.play().catch(() => {/* autoplay may be blocked; user can tap */});
      }
    }

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, groupIdx, storyIdx]);

  const handleDelete = async () => {
    if (!story || !user || story.user_id !== user.id) return;
    if (story.kind === "video" && story.video_url) {
      const videoPath = getOwnedStoryVideoPath(story.video_url, user.id);
      if (!videoPath) {
        toast.error("Could not verify ownership of the story video.");
        return;
      }
      const { error: mediaError } = await supabase.storage
        .from("story-videos")
        .remove([videoPath]);
      if (mediaError) {
        toast.error("Could not revoke access to the story video.");
        return;
      }
    }
    const { error } = await supabase.from("stories").delete().eq("id", story.id);
    if (error) {
      toast.error(
        story.kind === "video"
          ? "Video access was revoked, but the story could not be removed."
          : error.message,
      );
      return;
    }
    toast.success("Story removed");
    onStoryDeleted?.(story.id);
    next();
  };

  if (!group || !story) return null;

  const author = group.author;
  const isMine = user?.id === story.user_id;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="h-[80vh] max-h-[680px] max-w-md gap-0 overflow-hidden border-0 bg-black p-0"
      >
        <div
          className="relative flex h-full w-full flex-col overflow-hidden"
          style={{ backgroundImage: STORY_BG[story.background] ?? STORY_BG.warm }}
        >
          {/* progress bars */}
          <div className="absolute left-0 right-0 top-0 z-20 flex gap-1 p-2">
            {group.stories.map((_, i) => (
              <div key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
                <div
                  className="h-full bg-white transition-[width] duration-100"
                  style={{
                    width:
                      i < storyIdx ? "100%" : i === storyIdx ? `${progress * 100}%` : "0%",
                  }}
                />
              </div>
            ))}
          </div>

          {/* header */}
          <div className="relative z-20 flex items-center gap-2 p-3 pt-5 text-primary-foreground">
            <Avatar className="h-9 w-9 border-2 border-white/70">
              {author.avatar_url && <AvatarImage src={author.avatar_url} />}
              <AvatarFallback className="bg-primary text-xs text-primary-foreground">
                {initials(author.display_name || author.username)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">
                {author.display_name || author.username}
              </div>
              <div className="truncate text-[11px] opacity-80">
                {formatDistanceToNow(new Date(story.created_at), { addSuffix: true })}
              </div>
            </div>
            {isMine && (
              <Button
                size="icon"
                variant="ghost"
                onClick={handleDelete}
                className="h-8 w-8 rounded-full text-white hover:bg-white/20"
                aria-label="Delete story"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
            <Button
              size="icon"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="h-8 w-8 rounded-full text-white hover:bg-white/20"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* body */}
          <div className="relative z-10 flex flex-1 items-center justify-center p-6 text-center text-primary-foreground">
            {story.kind === "text" ? (
              <p className="break-words text-2xl font-bold leading-snug drop-shadow">
                {story.text_content}
              </p>
            ) : story.kind === "music" ? (
              <div className="w-full space-y-4">
                <div className="flex items-center justify-center gap-2">
                  <Headphones className="h-5 w-5" />
                  <span className="text-sm font-semibold opacity-90">Music story</span>
                </div>
                <p className="text-xl font-bold drop-shadow">
                  🎵 {story.audio_prompt ?? "Generated track"}
                </p>
                <audio
                  ref={audioRef}
                  src={story.audio_url ?? undefined}
                  controls
                  autoPlay
                  onTimeUpdate={(e) => {
                    const a = e.currentTarget;
                    if (a.duration) setProgress(a.currentTime / a.duration);
                  }}
                  onEnded={next}
                  className="w-full"
                />
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-black">
                <video
                  ref={videoRef}
                  src={story.video_url ?? undefined}
                  playsInline
                  autoPlay
                  controls
                  onTimeUpdate={(e) => {
                    const v = e.currentTarget;
                    if (v.duration) setProgress(v.currentTime / v.duration);
                  }}
                  onEnded={next}
                  className="h-full w-full object-contain"
                />
                <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/50 px-2 py-1 text-[11px] font-semibold text-white">
                  <VideoIcon className="h-3 w-3" /> Live
                </div>
              </div>
            )}
          </div>

          {/* nav zones */}
          <button
            type="button"
            aria-label="Previous"
            onClick={prev}
            className="absolute left-0 top-12 z-10 flex h-[calc(100%-3rem)] w-1/3 items-center justify-start pl-1 text-white/70 opacity-0 transition-opacity hover:opacity-100"
          >
            <ChevronLeft className="h-7 w-7" />
          </button>
          <button
            type="button"
            aria-label="Next"
            onClick={next}
            className="absolute right-0 top-12 z-10 flex h-[calc(100%-3rem)] w-1/3 items-center justify-end pr-1 text-white/70 opacity-0 transition-opacity hover:opacity-100"
          >
            <ChevronRight className="h-7 w-7" />
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default StoryViewer;