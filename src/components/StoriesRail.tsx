import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";

interface ProfileLite {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

const initials = (name: string) =>
  name.split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase();

const StoriesRail = () => {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState<ProfileLite[]>([]);
  const [me, setMe] = useState<ProfileLite | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .order("created_at", { ascending: false })
        .limit(12);
      const list = (data ?? []) as ProfileLite[];
      setMe(list.find((p) => p.id === user?.id) ?? null);
      setProfiles(list.filter((p) => p.id !== user?.id).slice(0, 8));
    })();
  }, [user]);

  const renderStory = (p: ProfileLite, label: string, isMe = false) => (
    <Link
      key={p.id + (isMe ? "-me" : "")}
      to={`/u/${p.username}`}
      className="group relative flex h-40 w-24 shrink-0 flex-col justify-end overflow-hidden rounded-2xl bg-secondary shadow-[var(--shadow-card)] transition-transform hover:scale-[1.02]"
    >
      <div
        className="absolute inset-0 opacity-80 transition-opacity group-hover:opacity-95"
        style={{ backgroundImage: "var(--gradient-warm)" }}
      />
      <div className="absolute left-2 top-2 rounded-full p-[2px] story-ring">
        <div className="rounded-full bg-card p-[2px]">
          {p.avatar_url ? (
            <img
              src={p.avatar_url}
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
    </Link>
  );

  return (
    <Card className="overflow-hidden p-3 shadow-[var(--shadow-card)]">
      <div className="flex gap-2 overflow-x-auto scrollbar-none">
        {/* Create story */}
        <div className="relative flex h-40 w-24 shrink-0 flex-col overflow-hidden rounded-2xl bg-secondary shadow-[var(--shadow-card)]">
          <div className="h-24 w-full bg-gradient-to-br from-primary/30 to-primary-glow/30" />
          <div className="absolute left-1/2 top-[5.25rem] -translate-x-1/2 rounded-full border-4 border-card bg-primary p-1.5 text-primary-foreground">
            <Plus className="h-4 w-4" />
          </div>
          <div className="mt-7 px-2 pb-2 text-center text-xs font-semibold">
            Create story
          </div>
        </div>
        {me && renderStory(me, "Your story", true)}
        {profiles.map((p) =>
          renderStory(p, p.display_name || p.username),
        )}
      </div>
    </Card>
  );
};

export default StoriesRail;