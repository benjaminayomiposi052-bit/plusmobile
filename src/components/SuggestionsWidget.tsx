import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { UserPlus, Check } from "lucide-react";

interface ProfileLite {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

const initials = (name: string) =>
  name.split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase();

const SuggestionsWidget = () => {
  const { user } = useAuth();
  const [people, setPeople] = useState<ProfileLite[]>([]);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: follows } = await supabase
        .from("follows")
        .select("following_id")
        .eq("follower_id", user.id);
      const followingIds = new Set((follows ?? []).map((f) => f.following_id));
      setFollowing(new Set(followingIds));

      const { data } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .neq("id", user.id)
        .limit(20);
      const list = (data ?? []) as ProfileLite[];
      const filtered = list.filter((p) => !followingIds.has(p.id)).slice(0, 5);
      setPeople(filtered);
    })();
  }, [user]);

  const follow = async (id: string) => {
    if (!user || busy.has(id)) return;
    setBusy((b) => new Set(b).add(id));
    const { error } = await supabase
      .from("follows")
      .insert({ follower_id: user.id, following_id: id });
    if (error) {
      toast.error(error.message);
    } else {
      setFollowing((f) => new Set(f).add(id));
      toast.success("Following");
    }
    setBusy((b) => {
      const n = new Set(b);
      n.delete(id);
      return n;
    });
  };

  if (!user || people.length === 0) return null;

  return (
    <Card className="p-4">
      <h3 className="mb-3 text-sm font-semibold text-muted-foreground">
        People you may know
      </h3>
      <div className="space-y-3">
        {people.map((p) => {
          const name = p.display_name || p.username;
          const isFollowing = following.has(p.id);
          return (
            <div key={p.id} className="flex items-center gap-3">
              <Link
                to={`/u/${p.username}`}
                className="shrink-0 transition-transform duration-75 active:scale-[0.95] touch-manipulation"
              >
                <Avatar className="h-10 w-10">
                  {p.avatar_url && <AvatarImage src={p.avatar_url} />}
                  <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                    {initials(name)}
                  </AvatarFallback>
                </Avatar>
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  to={`/u/${p.username}`}
                  className="block truncate text-sm font-semibold hover:underline"
                >
                  {name}
                </Link>
                <div className="truncate text-xs text-muted-foreground">
                  @{p.username}
                </div>
              </div>
              <Button
                size="sm"
                variant={isFollowing ? "outline" : "default"}
                onClick={() => !isFollowing && follow(p.id)}
                disabled={isFollowing || busy.has(p.id)}
                className="rounded-full px-3"
              >
                {isFollowing ? (
                  <>
                    <Check className="h-4 w-4" /> Following
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" /> Follow
                  </>
                )}
              </Button>
            </div>
          );
        })}
      </div>
    </Card>
  );
};

export default SuggestionsWidget;