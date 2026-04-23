import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";

export interface PostWithAuthor {
  id: string;
  content: string;
  created_at: string;
  user_id: string;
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
    <Card className="p-4 transition-shadow hover:shadow-[var(--shadow-soft)]">
      <div className="flex gap-3">
        <Link to={`/u/${username}`} className="shrink-0">
          <Avatar>
            {post.author?.avatar_url && <AvatarImage src={post.author.avatar_url} />}
            <AvatarFallback className="bg-gradient-to-br from-primary to-primary-glow text-primary-foreground">
              {initials(name)}
            </AvatarFallback>
          </Avatar>
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2 text-sm">
            <Link to={`/u/${username}`} className="truncate font-semibold hover:underline">
              {name}
            </Link>
            <Link to={`/u/${username}`} className="truncate text-muted-foreground hover:underline">
              @{username}
            </Link>
            <span className="text-muted-foreground">·</span>
            <span className="shrink-0 text-muted-foreground">
              {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}
            </span>
          </div>
          <p className="mt-1 whitespace-pre-wrap break-words text-foreground">{post.content}</p>
        </div>
      </div>
    </Card>
  );
};

export default PostCard;