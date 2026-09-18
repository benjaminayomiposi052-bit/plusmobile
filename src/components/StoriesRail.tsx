import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Music as MusicIcon, Video as VideoIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import CreateStoryDialog, { STORY_BG } from "./CreateStoryDialog";
import StoryViewer, { StoryGroup, StoryItem, StoryAuthor } from "./StoryViewer";

const initials = (name: string) =>
  name.split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase();

interface RawStory extends StoryItem {
  expires_at: string;
}

const StoriesRail = () => {
  const { user } = useAuth();
  const [stories, setStories] = useState<RawStory[]>([]);
  const [authorsById, setAuthorsById] = useState<Record<string, StoryAuthor>>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerStart, setViewerStart] = useState(0);

  const load = useCallback(async () => {
    const { data: rows } = await supabase
      .from("stories")
      .select("id, user_id, kind, text_content, background, audio_url, audio_prompt, video_url, created_at, expires_at")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(100);
    const list = (rows ?? []) as RawStory[];
    setStories(list);

    const userIds = Array.from(new Set(list.map((s) => s.user_id)));
    if (user && !userIds.includes(user.id)) userIds.push(user.id);
    if (userIds.length === 0) {
      setAuthorsById({});
      return;
    }
    const { data: profs } = await supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url")
      .in("id", userIds);
    const map: Record<string, StoryAuthor> = {};
    (profs ?? []).forEach((p) => {
      map[p.id] = p as StoryAuthor;
    });
    setAuthorsById(map);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  // Realtime: refresh on insert/delete
  useEffect(() => {
    const channel = supabase
      .channel("stories-rail")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "stories" },
        () => { load(); },
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [load]);

  // Group by user — current user first, then by most recent story
  const groups: StoryGroup[] = useMemo(() => {
    const byUser = new Map<string, StoryItem[]>();
    stories.forEach((s) => {
      const arr = byUser.get(s.user_id) ?? [];
      arr.push(s);
      byUser.set(s.user_id, arr);
    });
    const result: StoryGroup[] = [];
    byUser.forEach((items, uid) => {
      const author = authorsById[uid];
      if (!author) return;
      // oldest → newest within a group
      const ordered = [...items].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
      );
      result.push({ author, stories: ordered });
    });
    result.sort((a, b) => {
      if (user) {
        if (a.author.id === user.id) return -1;
        if (b.author.id === user.id) return 1;
      }
      const aLatest = a.stories[a.stories.length - 1].created_at;
      const bLatest = b.stories[b.stories.length - 1].created_at;
      return new Date(bLatest).getTime() - new Date(aLatest).getTime();
    });
    return result;
  }, [stories, authorsById, user]);

  const myAuthor = user ? authorsById[user.id] : undefined;
  const myGroupIdx = user ? groups.findIndex((g) => g.author.id === user.id) : -1;

  const openViewerForGroup = (idx: number) => {
    setViewerStart(idx);
    setViewerOpen(true);
  };

  return (
    <>
      <Card className="stories-shell overflow-hidden border-x-0 p-3 shadow-[var(--shadow-card)] sm:border-x">
        <div className="flex gap-2 overflow-x-auto scrollbar-none">
          {/* Create / Your story tile */}
          <button
            type="button"
            onClick={() => {
              if (myGroupIdx >= 0 && groups[myGroupIdx].stories.length > 0) {
                openViewerForGroup(myGroupIdx);
              } else {
                setCreateOpen(true);
              }
            }}
            className="group relative flex h-36 w-24 shrink-0 flex-col overflow-hidden rounded-lg bg-secondary text-left shadow-[var(--shadow-card)] transition-transform duration-75 ease-out hover:scale-[1.02] active:scale-[0.97] active:duration-0 touch-manipulation select-none sm:h-40"
          >
            <div className="h-24 w-full bg-gradient-to-br from-primary/40 to-primary-glow/40">
              {myAuthor?.avatar_url && (
                <img
                  src={myAuthor.avatar_url}
                  alt="You"
                  className="h-full w-full object-cover opacity-90"
                />
              )}
            </div>
            <div
              onClick={(e) => {
                e.stopPropagation();
                setCreateOpen(true);
              }}
              className="absolute left-1/2 top-[5.25rem] flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full border-4 border-card bg-primary text-primary-foreground transition-transform group-hover:scale-110"
              aria-label="Create story"
              role="button"
            >
              <Plus className="h-4 w-4" />
            </div>
            <div className="mt-7 px-2 pb-2 text-center text-xs font-semibold">
              {myGroupIdx >= 0 ? "Your story" : "Create story"}
            </div>
          </button>

          {/* Real story tiles */}
          {groups.map((g, idx) => {
            const latest = g.stories[g.stories.length - 1];
            const label = g.author.display_name || g.author.username;
            const bg = STORY_BG[latest.background] ?? STORY_BG.warm;
            return (
              <button
                key={g.author.id}
                type="button"
                onClick={() => openViewerForGroup(idx)}
                className="group relative flex h-36 w-24 shrink-0 flex-col justify-end overflow-hidden rounded-lg bg-secondary text-left shadow-[var(--shadow-card)] transition-transform duration-75 ease-out hover:scale-[1.02] active:scale-[0.97] active:duration-0 touch-manipulation select-none sm:h-40"
              >
                <div
                  className="absolute inset-0 opacity-90 transition-opacity group-hover:opacity-100"
                  style={{ backgroundImage: bg }}
                />
                {latest.kind === "text" && latest.text_content && (
                  <div className="absolute inset-x-2 top-10 line-clamp-3 text-center text-[11px] font-semibold text-primary-foreground drop-shadow">
                    {latest.text_content}
                  </div>
                )}
                {latest.kind === "music" && (
                  <div className="absolute inset-x-2 top-12 flex flex-col items-center text-primary-foreground drop-shadow">
                    <MusicIcon className="h-5 w-5" />
                    <span className="mt-1 line-clamp-2 text-center text-[10px] font-semibold">
                      {latest.audio_prompt ?? "Music"}
                    </span>
                  </div>
                )}
                {latest.kind === "video" && (
                  <>
                    {latest.video_url && (
                      <video
                        src={latest.video_url}
                        muted
                        playsInline
                        preload="metadata"
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    )}
                    <div className="absolute inset-x-2 top-12 flex flex-col items-center text-primary-foreground drop-shadow">
                      <VideoIcon className="h-5 w-5" />
                      <span className="mt-1 text-center text-[10px] font-semibold">Live</span>
                    </div>
                  </>
                )}
                <div className="absolute left-2 top-2 rounded-full p-[2px] story-ring">
                  <div className="rounded-full bg-card p-[2px]">
                    {g.author.avatar_url ? (
                      <img
                        src={g.author.avatar_url}
                        alt={label}
                        className="h-8 w-8 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                        {initials(label)}
                      </div>
                    )}
                  </div>
                </div>
                <div className="relative z-10 truncate p-2 text-xs font-semibold text-primary-foreground drop-shadow">
                  {label}
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      <CreateStoryDialog open={createOpen} onOpenChange={setCreateOpen} />
      {viewerOpen && groups.length > 0 && (
        <StoryViewer
          open={viewerOpen}
          onOpenChange={setViewerOpen}
          groups={groups}
          startGroupIndex={Math.min(viewerStart, groups.length - 1)}
          onStoryDeleted={(id) => setStories((s) => s.filter((x) => x.id !== id))}
        />
      )}
    </>
  );
};

export default StoriesRail;