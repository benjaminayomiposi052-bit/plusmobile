import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ThumbsUp, MessageCircle, Share2 } from "lucide-react";

export interface PostWithAuthor {
  id: string;
  content: string | null;
  created_at: string;
  user_id: string;
  audio_url?: string | null;
  audio_prompt?: string | null;
  author?: {
    username: string;
    display_name: string | null;
    avatar_url: string | null;
  } | null;
}

const initials = (name: string) =>
  name.split(" ").map(s => s[0]).join("").slice(0, 2).toUpperCase();

const PostCard = ({ post }: { post: PostWithAuthor }) => {
  const name = post.author?.display_name || post.author?.username || "User";
  const username = post.author?.username || "";
  return (
    <Card className="overflow-hidden shadow-[var(--shadow-card)]">
      <div className="flex items-center gap-3 px-4 pt-3">
        <Link to={`/u/${username}`} className="shrink-0">
          <Avatar className="h-10 w-10">
            {post.author?.avatar_url && <AvatarImage src={post.author.avatar_url} />}
            <AvatarFallback className="bg-primary text-primary-foreground">
              {initials(name)}
            </AvatarFallback>
          </Avatar>
        </Link>
        <div className="min-w-0 flex-1">
          <Link to={`/u/${username}`} className="block truncate text-[15px] font-semibold hover:underline">
            {name}
          </Link>
          <div className="text-xs text-muted-foreground">
            {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })} · @{username}
          </div>
        </div>
      </div>
      {post.content && (
        <p className="whitespace-pre-wrap break-words px-4 pb-3 pt-2 text-[15px] leading-relaxed text-foreground">
          {post.content}
        </p>
      )}
      {post.audio_url && (
        <div
          className="mx-4 mb-3 rounded-2xl p-4 text-primary-foreground shadow-[var(--shadow-glow)]"
          style={{ backgroundImage: "var(--gradient-warm)" }}
        >
          {post.audio_prompt && (
            <p className="mb-2 text-sm font-medium opacity-90">🎵 {post.audio_prompt}</p>
          )}
          <audio
            controls
            preload="none"
            src={post.audio_url}
            className="w-full"
          />
        </div>
      )}
      <div className="mx-4 grid grid-cols-3 gap-1 border-t border-border py-1">
        <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-primary">
          <ThumbsUp className="h-5 w-5" /> Like
        </Button>
        <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
          <MessageCircle className="h-5 w-5" /> Comment
        </Button>
        <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
          <Share2 className="h-5 w-5" /> Share
        </Button>
      </div>
    </Card>
  );
};

export default PostCard;