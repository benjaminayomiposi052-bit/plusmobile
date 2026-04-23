import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, Trash2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

interface CommentRow {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  author?: {
    username: string;
    display_name: string | null;
    avatar_url: string | null;
  } | null;
}

const initials = (name: string) =>
  name.split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase();

const CommentsDialog = ({
  postId,
  open,
  onOpenChange,
  onCountChange,
}: {
  postId: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCountChange?: (n: number) => void;
}) => {
  const { user } = useAuth();
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("post_comments")
      .select(
        "id, user_id, content, created_at, profiles:user_id(username, display_name, avatar_url)",
      )
      .eq("post_id", postId)
      .order("created_at", { ascending: true });
    const rows = (data ?? []).map((c: any) => ({
      id: c.id,
      user_id: c.user_id,
      content: c.content,
      created_at: c.created_at,
      author: c.profiles,
    }));
    setComments(rows);
    onCountChange?.(rows.length);
    setLoading(false);
  }, [postId, onCountChange]);

  useEffect(() => {
    if (!open) return;
    load();
  }, [open, load]);

  // Realtime updates while open
  useEffect(() => {
    if (!open) return;
    const channel = supabase
      .channel(`comments-${postId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "post_comments", filter: `post_id=eq.${postId}` },
        () => load(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [open, postId, load]);

  const submit = async () => {
    const text = draft.trim();
    if (!user || !text) return;
    setSending(true);
    const { error } = await supabase.from("post_comments").insert({
      post_id: postId,
      user_id: user.id,
      content: text.slice(0, 500),
    });
    setSending(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setDraft("");
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("post_comments").delete().eq("id", id);
    if (error) toast.error(error.message);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-0">
        <DialogHeader className="border-b border-border p-4">
          <DialogTitle>Comments</DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[55vh]">
          <div className="space-y-3 p-4">
            {loading ? (
              <div className="flex justify-center py-6">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : comments.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Be the first to comment.
              </p>
            ) : (
              comments.map((c) => {
                const name = c.author?.display_name || c.author?.username || "User";
                const username = c.author?.username || "";
                const mine = c.user_id === user?.id;
                return (
                  <div key={c.id} className="flex gap-3">
                    <Link to={`/u/${username}`} className="shrink-0">
                      <Avatar className="h-9 w-9">
                        {c.author?.avatar_url && <AvatarImage src={c.author.avatar_url} />}
                        <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                          {initials(name)}
                        </AvatarFallback>
                      </Avatar>
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="rounded-2xl bg-secondary px-3 py-2">
                        <Link
                          to={`/u/${username}`}
                          className="block truncate text-sm font-semibold hover:underline"
                        >
                          {name}
                        </Link>
                        <p className="whitespace-pre-wrap break-words text-sm text-foreground">
                          {c.content}
                        </p>
                      </div>
                      <div className="mt-1 flex items-center gap-3 px-3 text-xs text-muted-foreground">
                        <span>
                          {formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}
                        </span>
                        {mine && (
                          <button
                            onClick={() => remove(c.id)}
                            className="flex items-center gap-1 hover:text-destructive"
                          >
                            <Trash2 className="h-3 w-3" /> Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="flex items-center gap-2 border-t border-border p-3"
        >
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, 500))}
            placeholder="Write a comment…"
            className="h-10 rounded-full border-0 bg-secondary px-4 focus-visible:ring-1"
          />
          <Button
            type="submit"
            size="icon"
            disabled={!draft.trim() || sending}
            className="h-10 w-10 shrink-0 rounded-full"
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default CommentsDialog;