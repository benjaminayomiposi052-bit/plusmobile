import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  Search,
  X,
  Pin,
  PinOff,
  Camera,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import SuggestionsWidget from "@/components/SuggestionsWidget";
import NotificationsPanel from "@/components/NotificationsPanel";
import { useSettingsPrefs, type CardId } from "@/hooks/useSettingsPrefs";

const Settings = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { theme, setTheme, themes } = useTheme();
  const { isPinned, togglePin, setTheme: persistTheme, prefs, loaded: prefsLoaded, orderedCards } =
    useSettingsPrefs();
  const [currentUsername, setCurrentUsername] = useState<string>("");
  const [username, setUsername] = useState("");
  const [valid, setValid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [displayName, setDisplayName] = useState<string>("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [avatarBusy, setAvatarBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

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

  // Apply saved theme from backend on first load (so it follows the user across devices)
  useEffect(() => {
    if (!prefsLoaded) return;
    if (prefs.theme && prefs.theme !== theme) {
      // setTheme accepts our ThemeId union; cast since the DB stores a string
      setTheme(prefs.theme as Parameters<typeof setTheme>[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefsLoaded]);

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

  const onPickAvatar = () => fileRef.current?.click();

  const onAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;
    if (!file.type.startsWith("image/")) return toast.error("Pick an image file");
    if (file.size > 5 * 1024 * 1024) return toast.error("Max 5MB");
    setAvatarBusy(true);
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${user.id}/avatar-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, {
      upsert: true,
      contentType: file.type,
    });
    if (upErr) {
      setAvatarBusy(false);
      return toast.error(upErr.message);
    }
    const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
    const url = pub.publicUrl;
    const { error: updErr } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", user.id);
    setAvatarBusy(false);
    if (updErr) return toast.error(updErr.message);
    setAvatarUrl(url);
    toast.success("Profile picture updated");
  };

  const removeAvatar = async () => {
    if (!user) return;
    setAvatarBusy(true);
    const { error } = await supabase.from("profiles").update({ avatar_url: null }).eq("id", user.id);
    setAvatarBusy(false);
    if (error) return toast.error(error.message);
    setAvatarUrl(null);
    toast.success("Profile picture removed");
  };

  if (!loaded || !prefsLoaded) {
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

  const q = query.trim().toLowerCase();
  const matches = (...fields: (string | undefined | null)[]) =>
    !q || fields.some((f) => (f ?? "").toLowerCase().includes(q));

  const filteredQuickLinks = quickLinks.filter((l) => matches(l.label, l.sub));
  const filteredThemes = themes.filter((t) =>
    matches(t.name, t.description, "theme"),
  );
  const filteredTrending = trending.filter((t) =>
    matches(t.tag, t.posts, "trending"),
  );

  // Section visibility — keep section visible when query is empty
  const showQuick = !q || filteredQuickLinks.length > 0;
  const showHandle = matches("handle", "username", "identity", "@" + currentUsername);
  const showTheme = !q || filteredThemes.length > 0 || matches("theme", "appearance", "color");
  const showNotifications = matches("notifications", "alerts", "activity");
  const showSuggestions = matches("people", "suggestions", "follow", "friends");
  const showTrending = !q || filteredTrending.length > 0 || matches("trending");

  const anyVisible =
    showQuick ||
    showHandle ||
    showTheme ||
    showNotifications ||
    showSuggestions ||
    showTrending;

  const PinButton = ({ id }: { id: CardId }) => {
    const pinned = isPinned(id);
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => {
          togglePin(id);
          toast.success(pinned ? "Unpinned" : "Pinned to top");
        }}
        className={cn(
          "h-8 w-8 shrink-0 rounded-full",
          pinned && "bg-primary/15 text-primary",
        )}
        aria-label={pinned ? "Unpin card" : "Pin card to top"}
        title={pinned ? "Unpin" : "Pin to top"}
      >
        {pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
      </Button>
    );
  };

  const cardSections: Record<CardId, JSX.Element | null> = {
    quick: showQuick ? (
      <Card key="quick" className="p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">
              Quick access
              {isPinned("quick") && (
                <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                  <Pin className="h-3 w-3" /> Pinned
                </span>
              )}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Everything from the sidebars, in one place.
            </p>
          </div>
          <PinButton id="quick" />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {filteredQuickLinks.map((l) => (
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
    ) : null,

    notifications: showNotifications ? (
      <div key="notifications" className="relative">
        {isPinned("notifications") && (
          <span className="absolute -top-2 left-4 z-10 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground shadow">
            <Pin className="h-3 w-3" /> Pinned
          </span>
        )}
        <div className="absolute right-3 top-3 z-10">
          <PinButton id="notifications" />
        </div>
        <NotificationsPanel />
      </div>
    ) : null,

    handle: showHandle ? (
      <Card key="handle" className="p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">
              Your handle
              {isPinned("handle") && (
                <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                  <Pin className="h-3 w-3" /> Pinned
                </span>
              )}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              People mention and find you with @{currentUsername}.
            </p>
          </div>
          <PinButton id="handle" />
        </div>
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
    ) : null,

    theme: showTheme ? (
      <Card key="theme" className="p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">
              Theme
              {isPinned("theme") && (
                <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                  <Pin className="h-3 w-3" /> Pinned
                </span>
              )}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Pick a vibe. Your choice syncs across your devices.
            </p>
          </div>
          <PinButton id="theme" />
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(filteredThemes.length > 0 ? filteredThemes : themes).map((t) => {
            const active = t.id === theme;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTheme(t.id);
                  persistTheme(t.id);
                }}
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
    ) : null,

    suggestions: showSuggestions ? (
      <div key="suggestions" className="relative">
        {isPinned("suggestions") && (
          <span className="absolute -top-2 left-4 z-10 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground shadow">
            <Pin className="h-3 w-3" /> Pinned
          </span>
        )}
        <div className="absolute right-3 top-3 z-10">
          <PinButton id="suggestions" />
        </div>
        <SuggestionsWidget />
      </div>
    ) : null,

    trending: showTrending ? (
      <Card key="trending" className="p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">
              Trending on Pulse
              {isPinned("trending") && (
                <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                  <Pin className="h-3 w-3" /> Pinned
                </span>
              )}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              What people are listening to right now.
            </p>
          </div>
          <PinButton id="trending" />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {(filteredTrending.length > 0 ? filteredTrending : trending).map((t) => (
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
    ) : null,
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <Card className="p-6">
        <h1 className="text-2xl font-bold">Account settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your identity, theme, and quickly reach everything in Pulse. Pin cards to the top — your layout is saved to your account.
        </p>
        <div className="mt-5 flex items-center gap-4">
          <div className="relative">
            <Avatar className="h-20 w-20 border-2 border-border">
              {avatarUrl && <AvatarImage src={avatarUrl} />}
              <AvatarFallback className="bg-primary text-primary-foreground text-xl">
                {(displayName || currentUsername || "U").slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <button
              type="button"
              onClick={onPickAvatar}
              disabled={avatarBusy}
              className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow ring-2 ring-card disabled:opacity-50"
              aria-label="Change profile picture"
            >
              <Camera className="h-4 w-4" />
            </button>
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold">{displayName || currentUsername}</div>
            <div className="truncate text-xs text-muted-foreground">@{currentUsername}</div>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={onPickAvatar} disabled={avatarBusy}>
                <Camera className="h-4 w-4" /> {avatarUrl ? "Change photo" : "Upload photo"}
              </Button>
              {avatarUrl && (
                <Button size="sm" variant="ghost" onClick={removeAvatar} disabled={avatarBusy}>
                  <Trash2 className="h-4 w-4" /> Remove
                </Button>
              )}
            </div>
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={onAvatarFile} />
        </div>
        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search settings, friends, saved, events, trending…"
            className="h-11 rounded-full border-0 bg-secondary pl-9 pr-10 focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="Search settings"
          />
          {query && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setQuery("")}
              className="absolute right-1 top-1/2 h-9 w-9 -translate-y-1/2 rounded-full"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </Card>

      {q && !anyVisible && (
        <Card className="p-10 text-center">
          <Search className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">No results for "{query}"</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Try Friends, Saved, Events, Theme, or a hashtag.
          </p>
        </Card>
      )}

      {orderedCards().map((id) => cardSections[id])}
    </div>
  );
};

export default Settings;