import { useEffect, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import PostCard, { PostWithAuthor } from "@/components/PostCard";
import { toast } from "sonner";
import { CalendarDays, MessageCircle } from "lucide-react";
import { format } from "date-fns";

interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  created_at: string;
}

const initials = (name: string) =>
  name.split(" ").map(s => s[0]).join("").slice(0, 2).toUpperCase();

const ProfilePage = () => {
  const { username } = useParams<{ username: string }>();
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<PostWithAuthor[]>([]);
  const [followers, setFollowers] = useState(0);
  const [following, setFollowing] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!username) return;
    setLoading(true);
    const { data: prof } = await supabase
      .from("profiles")
      .select("*")
      .eq("username", username)
      .maybeSingle();
    if (!prof) {
      setProfile(null);
      setLoading(false);
      return;
    }
    setProfile(prof as Profile);

    const [{ data: postRows }, { count: fc }, { count: fwc }, { data: rel }] = await Promise.all([
      supabase
        .from("posts")
        .select("id, content, created_at, user_id, audio_url, audio_prompt, plays_count")
        .eq("user_id", prof.id)
        .order("created_at", { ascending: false })
        .limit(20),
      supabase.from("follows").select("*", { count: "exact", head: true }).eq("following_id", prof.id),
      supabase.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", prof.id),
      user
        ? supabase
            .from("follows")
            .select("follower_id")
            .eq("follower_id", user.id)
            .eq("following_id", prof.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const author = {
      username: prof.username,
      display_name: prof.display_name,
      avatar_url: prof.avatar_url,
    };
    setPosts((postRows ?? []).map((p) => ({ ...p, author })));
    setFollowers(fc ?? 0);
    setFollowing(fwc ?? 0);
    setIsFollowing(!!rel);
    setLoading(false);
  }, [username, user]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleFollow = async () => {
    if (!user || !profile) return;
    setBusy(true);
    if (isFollowing) {
      const { error } = await supabase
        .from("follows")
        .delete()
        .eq("follower_id", user.id)
        .eq("following_id", profile.id);
      if (error) toast.error(error.message);
      else {
        setIsFollowing(false);
        setFollowers((c) => Math.max(0, c - 1));
      }
    } else {
      const { error } = await supabase.from("follows").insert({
        follower_id: user.id,
        following_id: profile.id,
      });
      if (error) toast.error(error.message);
      else {
        setIsFollowing(true);
        setFollowers((c) => c + 1);
      }
    }
    setBusy(false);
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!profile) {
    return (
      <Card className="p-10 text-center">
        <h1 className="text-xl font-semibold">User not found</h1>
        <p className="mt-1 text-muted-foreground">No profile for @{username}</p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/">Back to feed</Link>
        </Button>
      </Card>
    );
  }

  const isSelf = user?.id === profile.id;
  const name = profile.display_name || profile.username;

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="h-24 sm:h-32" style={{ backgroundImage: "var(--gradient-warm)" }} />
        <div className="p-4 sm:p-6">
          <div className="-mt-14 sm:-mt-16 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <Avatar className="h-20 w-20 sm:h-24 sm:w-24 border-4 border-background">
              {profile.avatar_url && <AvatarImage src={profile.avatar_url} />}
              <AvatarFallback className="bg-gradient-to-br from-primary to-primary-glow text-2xl text-primary-foreground">
                {initials(name)}
              </AvatarFallback>
            </Avatar>
            {!isSelf && user && (
              <div className="flex w-full sm:w-auto gap-2">
                <Button asChild variant="outline" className="flex-1 sm:flex-none">
                  <Link to={`/messages/${profile.username}`}>
                    <MessageCircle className="h-4 w-4" /> Message
                  </Link>
                </Button>
                <Button
                  onClick={toggleFollow}
                  disabled={busy}
                  variant={isFollowing ? "outline" : "default"}
                  className="flex-1 sm:flex-none"
                >
                  {isFollowing ? "Following" : "Follow"}
                </Button>
              </div>
            )}
          </div>
          <div className="mt-4">
            <h1 className="text-xl sm:text-2xl font-bold break-words">{name}</h1>
            <p className="text-muted-foreground">@{profile.username}</p>
            {profile.bio && <p className="mt-3 whitespace-pre-wrap text-foreground">{profile.bio}</p>}
            <div className="mt-3 flex items-center gap-1 text-sm text-muted-foreground">
              <CalendarDays className="h-4 w-4" />
              Joined {format(new Date(profile.created_at), "MMMM yyyy")}
            </div>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <div>
                <span className="font-bold text-foreground">{following}</span>{" "}
                <span className="text-muted-foreground">Following</span>
              </div>
              <div>
                <span className="font-bold text-foreground">{followers}</span>{" "}
                <span className="text-muted-foreground">{followers === 1 ? "Follower" : "Followers"}</span>
              </div>
              <div>
                <span className="font-bold text-foreground">{posts.length}</span>{" "}
                <span className="text-muted-foreground">{posts.length === 1 ? "Post" : "Posts"}</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Recent posts</h2>
        {posts.length === 0 ? (
          <Card className="p-8 text-center text-muted-foreground">No posts yet.</Card>
        ) : (
          <div className="space-y-3">
            {posts.map((p) => <PostCard key={p.id} post={p} />)}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProfilePage;