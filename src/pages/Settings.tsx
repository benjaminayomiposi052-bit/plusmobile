import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import HandlePicker from "@/components/HandlePicker";
import { useTheme } from "@/contexts/ThemeContext";
import {
  Check,
  User as UserIcon,
  Users,
  Bookmark,
  Video,
  Store,
  Calendar,
  MessageCircle,
  Bell,
} from "lucide-react";
import { cn } from "@/lib/utils";
import SuggestionsWidget from "@/components/SuggestionsWidget";
import NotificationsPanel from "@/components/NotificationsPanel";

const Settings = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { theme, setTheme, themes } = useTheme();
  const [currentUsername, setCurrentUsername] = useState<string>("");
  const [username, setUsername] = useState("");
  const [valid, setValid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [displayName, setDisplayName] = useState<string>("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("username, display_name, avatar_url")
        .eq("id", user.id)
        .maybeSingle();
      if (data?.username) {
        setCurrentUsername(data.username);
        setUsername(data.username);
      }
      setDisplayName(data?.display_name || data?.username || "");
      setAvatarUrl(data?.avatar_url ?? null);
      setLoaded(true);
    })();
  }, [user]);

  const save = async () => {
    if (!user || !valid || username === currentUsername) return;
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({ username })
      .eq("id", user.id);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Handle updated");
    setCurrentUsername(username);
    navigate(`/u/${username}`);
  };

  if (!loaded) {
    return (
      <div className="flex justify-center py-20">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  const quickLinks = [
    {
      icon: UserIcon,
      label: displayName || "Your profile",
      sub: currentUsername ? `@${currentUsername}` : "View your page",
      to: currentUsername ? `/u/${currentUsername}` : "#",
    },
    { icon: MessageCircle, label: "Messages", sub: "Direct chats", to: "/messages" },
    { icon: Bell, label: "Notifications", sub: "Activity & mentions", to: "#" },
    { icon: Users, label: "Friends", sub: "People you follow", to: "#" },
    { icon: Bookmark, label: "Saved", sub: "Your bookmarks", to: "#" },
    { icon: Video, label: "Watch", sub: "Videos & reels", to: "#" },
    { icon: Store, label: "Marketplace", sub: "Browse listings", to: "#" },
    { icon: Calendar, label: "Events", sub: "Upcoming meetups", to: "#" },
  ];

  const trending = [
    { tag: "#lofi", posts: "2.4k tracks" },
    { tag: "#sunsetvibes", posts: "892 posts" },
    { tag: "#aimusic", posts: "1.1k tracks" },
    { tag: "#latenight", posts: "534 posts" },
  ];

  return (
    <div className="space-y-4 animate-fade-in">
      <Card className="p-6">
        <h1 className="text-2xl font-bold">Account settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your identity, theme, and quickly reach everything in Pulse.
        </p>
      </Card>

      {/* Quick access — surfaces all sidebar/outer links in one place */}
      <Card className="p-6">
        <h2 className="text-base font-semibold">Quick access</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Everything from the sidebars, in one place.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {quickLinks.map((l) => (
            <Link
              key={l.label}
              to={l.to}
              className="group flex items-center gap-3 rounded-xl border border-border bg-secondary/40 p-3 transition-all duration-75 hover:border-primary/50 hover:bg-secondary active:scale-[0.98] touch-manipulation"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <l.icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {l.label}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {l.sub}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </Card>

      {/* Notifications preview */}
      <NotificationsPanel />

      <Card className="p-6">
        <h2 className="text-base font-semibold">Your handle</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          People mention and find you with @{currentUsername}.
        </p>
        <div className="mt-4">
          <HandlePicker
            value={username}
            onChange={setUsername}
            onValidityChange={setValid}
            excludeUsername={currentUsername}
            seed={currentUsername}
          />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button
            variant="outline"
            onClick={() => setUsername(currentUsername)}
            disabled={busy || username === currentUsername}
          >
            Reset
          </Button>
          <Button
            onClick={save}
            disabled={busy || !valid || username === currentUsername}
          >
            {busy ? "Saving…" : "Save handle"}
          </Button>
        </div>
      </Card>
      <Card className="p-6">
        <h2 className="text-base font-semibold">Theme</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Pick a vibe. Your choice is saved on this device.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {themes.map((t) => {
            const active = t.id === theme;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                className={cn(
                  "group relative flex items-center gap-3 rounded-xl border p-3 text-left transition-all duration-75 active:scale-[0.98] touch-manipulation",
                  active
                    ? "border-primary bg-primary/5 shadow-[var(--shadow-glow)]"
                    : "border-border bg-secondary/40 hover:border-primary/50 hover:bg-secondary",
                )}
              >
                <span
                  className="h-12 w-12 shrink-0 rounded-full border border-border"
                  style={{ backgroundImage: t.swatch }}
                  aria-hidden
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{t.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {t.description}
                  </span>
                </span>
                {active && (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Suggestions — visible from any device */}
      <SuggestionsWidget />

      {/* Trending — mirrors the right sidebar widget */}
      <Card className="p-6">
        <h2 className="text-base font-semibold">Trending on Pulse</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          What people are listening to right now.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {trending.map((t) => (
            <button
              key={t.tag}
              type="button"
              className="rounded-lg border border-border bg-secondary/40 px-3 py-2 text-left transition-all duration-75 hover:border-primary/50 hover:bg-secondary active:scale-[0.98] touch-manipulation"
            >
              <div className="text-sm font-semibold gradient-text">{t.tag}</div>
              <div className="text-xs text-muted-foreground">{t.posts}</div>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
};

export default Settings;