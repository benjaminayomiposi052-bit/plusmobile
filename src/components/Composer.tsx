import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Image as ImageIcon, Smile, Video } from "lucide-react";
import { useEffect } from "react";

const MAX = 500;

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
    if (!user || !content.trim()) return;
    setSubmitting(true);
    const { error } = await supabase.from("posts").insert({
      user_id: user.id,
      content: content.trim(),
    });
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setContent("");
    onPosted?.();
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
          placeholder={`What's on your mind, ${name.split(" ")[0]}?`}
          className="min-h-[60px] flex-1 resize-none rounded-2xl border-0 bg-secondary px-4 py-2.5 text-base focus-visible:ring-1"
        />
      </div>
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
          <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
            <Smile className="h-5 w-5 text-[hsl(45_95%_55%)]" />
            <span className="hidden sm:inline">Feeling</span>
          </Button>
        </div>
        <div className="flex items-center gap-3">
          <span className={`text-xs ${content.length > MAX - 50 ? "text-destructive" : "text-muted-foreground"}`}>
            {content.length}/{MAX}
          </span>
          <Button onClick={submit} disabled={!content.trim() || submitting} size="sm" className="rounded-full px-5">
            {submitting ? "Posting..." : "Post"}
          </Button>
        </div>
      </div>
    </Card>
  );
};

export default Composer;