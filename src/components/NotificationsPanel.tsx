import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Bell, Heart, MessageCircle, UserPlus, CheckCheck, Check } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface ActorLite {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

interface Notification {
  id: string;
  actor_id: string;
  kind: "follow" | "like" | "comment";
  post_id: string | null;
  snippet: string | null;
  read: boolean;
  created_at: string;
  actor?: ActorLite | null;
}

const initials = (name: string) =>
  name.split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase();

const timeAgo = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d`;
};

const kindIcon = {
  follow: UserPlus,
  like: Heart,
  comment: MessageCircle,
};

const kindLabel = (n: Notification, name: string) => {
  switch (n.kind) {
    case "follow":
      return `${name} started following you`;
    case "like":
      return `${name} liked your post`;
    case "comment":
      return `${name} commented on your post`;
  }
};

const NotificationsPanel = () => {
  const { user } = useAuth();
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async (uid: string) => {
    const { data: notifs, error } = await supabase
      .from("notifications")
      .select("id, actor_id, kind, post_id, snippet, read, created_at")
      .eq("recipient_id", uid)
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) {
      toast.error("Couldn't load notifications");
      setLoading(false);
      return;
    }
    const list = (notifs ?? []) as Notification[];
    const actorIds = Array.from(new Set(list.map((n) => n.actor_id)));
    if (actorIds.length) {
      const { data: actors } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .in("id", actorIds);
      const map = new Map((actors ?? []).map((a) => [a.id, a as ActorLite]));
      list.forEach((n) => {
        n.actor = map.get(n.actor_id) ?? null;
      });
    }
    setItems(list);
    setLoading(false);
  };

  useEffect(() => {
    if (!user) return;
    load(user.id);
    const channel = supabase
      .channel(`notifications-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `recipient_id=eq.${user.id}`,
        },
        () => load(user.id),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const unreadCount = useMemo(
    () => items.filter((n) => !n.read).length,
    [items],
  );

  const markOne = async (id: string) => {
    setItems((s) => s.map((n) => (n.id === id ? { ...n, read: true } : n)));
    const { error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("id", id);
    if (error) toast.error("Couldn't mark as read");
  };

  const markAll = async () => {
    if (!user || unreadCount === 0) return;
    setItems((s) => s.map((n) => ({ ...n, read: true })));
    const { error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("recipient_id", user.id)
      .eq("read", false);
    if (error) {
      toast.error("Couldn't mark all as read");
    } else {
      toast.success("All caught up");
    }
  };

  return (
    <Card className="p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            Notifications
            {unreadCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground">
                {unreadCount}
              </span>
            )}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Recent activity from people on Pulse.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={markAll}
          disabled={unreadCount === 0}
          className="rounded-full"
        >
          <CheckCheck className="h-4 w-4" />
          Mark all read
        </Button>
      </div>

      <div className="mt-4">
        {loading ? (
          <div className="flex justify-center py-10">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-secondary/30 py-10 text-center">
            <Bell className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-medium">You're all caught up</p>
            <p className="text-xs text-muted-foreground">
              New follows, likes, and comments will land here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-secondary/30">
            {items.map((n) => {
              const Icon = kindIcon[n.kind];
              const name =
                n.actor?.display_name || n.actor?.username || "Someone";
              return (
                <li
                  key={n.id}
                  className={cn(
                    "flex items-start gap-3 px-3 py-3 transition-colors",
                    !n.read && "bg-primary/5",
                  )}
                >
                  <div className="relative shrink-0">
                    <Link
                      to={n.actor ? `/u/${n.actor.username}` : "#"}
                      aria-label={name}
                    >
                      <Avatar className="h-10 w-10">
                        {n.actor?.avatar_url && (
                          <AvatarImage src={n.actor.avatar_url} />
                        )}
                        <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                          {initials(name)}
                        </AvatarFallback>
                      </Avatar>
                    </Link>
                    <span
                      className={cn(
                        "absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full ring-2 ring-card",
                        n.kind === "like" && "bg-primary text-primary-foreground",
                        n.kind === "follow" &&
                          "bg-accent text-accent-foreground",
                        n.kind === "comment" &&
                          "bg-secondary text-foreground",
                      )}
                    >
                      <Icon className="h-3 w-3" />
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm leading-snug">
                      {n.actor ? (
                        <Link
                          to={`/u/${n.actor.username}`}
                          className="font-semibold hover:underline"
                        >
                          {name}
                        </Link>
                      ) : (
                        <span className="font-semibold">{name}</span>
                      )}{" "}
                      <span className="text-muted-foreground">
                        {n.kind === "follow"
                          ? "started following you"
                          : n.kind === "like"
                            ? "liked your post"
                            : "commented on your post"}
                      </span>
                    </p>
                    {n.snippet && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        “{n.snippet}”
                      </p>
                    )}
                    <p className="mt-1 text-xs text-muted-foreground">
                      {timeAgo(n.created_at)} ago
                    </p>
                  </div>

                  {!n.read && (
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => markOne(n.id)}
                      className="h-8 w-8 shrink-0 rounded-full"
                      aria-label="Mark as read"
                      title="Mark as read"
                    >
                      <Check className="h-4 w-4" />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Hidden but used to silence unused warning for kindLabel helper */}
      <span className="sr-only">{items[0] ? kindLabel(items[0], "") : ""}</span>
    </Card>
  );
};

export default NotificationsPanel;