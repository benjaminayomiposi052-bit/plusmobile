import { Outlet, Link, NavLink, useNavigate } from "react-router-dom";
import {
  Home,
  User as UserIcon,
  LogOut,
  Search,
  Bell,
  MessageCircle,
  Users,
  Bookmark,
  Calendar,
  Video,
  Store,
  Music,
  Settings as SettingsIcon,
  Plus,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import SuggestionsWidget from "@/components/SuggestionsWidget";
import ThemeSwitcher from "@/components/ThemeSwitcher";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import SideChat from "@/components/SideChat";
import NotificationsPanel from "@/components/NotificationsPanel";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface ProfileLite {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

const initials = (name: string) =>
  name.split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase();

const Layout = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<ProfileLite | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("username, display_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => setProfile(data as ProfileLite | null));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const loadUnread = async () => {
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", user.id)
        .eq("read", false);
      setUnread(count ?? 0);
    };
    loadUnread();
    const channel = supabase
      .channel(`notif-badge-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `recipient_id=eq.${user.id}`,
        },
        loadUnread,
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, notifOpen]);

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  const runSearch = (value: string) => {
    const query = value.trim().replace(/^#/, "");
    navigate(query ? `/?tag=${encodeURIComponent(query)}` : "/");
  };

  const displayName = profile?.display_name || profile?.username || "You";
  const leftLinks = [
    { icon: UserIcon, label: displayName, to: profile?.username ? `/u/${profile.username}` : "#" },
    { icon: Users, label: "Friends", to: "/friends" },
    { icon: Music, label: "Music", to: "/ai/music" },
    { icon: Store, label: "Marketplace", to: "/marketplace" },
    { icon: Video, label: "Watch", to: "/watch" },
    { icon: Bookmark, label: "Saved", to: "/saved" },
    { icon: Calendar, label: "Events", to: "/events" },
    { icon: SettingsIcon, label: "Settings", to: "/settings" },
  ];

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-xl shadow-[var(--shadow-card)]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4">
          {/* Left: logo + search */}
          <div className="flex flex-1 items-center gap-2">
            <Link
              to="/"
              className="group flex items-center gap-2"
              aria-label="plus home"
            >
              <span className="text-2xl font-black gradient-text">
                plus
              </span>
            </Link>
            <div className="relative hidden sm:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search people, music, posts…"
                 value={search}
                 onChange={(event) => setSearch(event.target.value)}
                 onKeyDown={(event) => event.key === "Enter" && runSearch(search)}
                 className="h-10 w-64 rounded-full border-0 bg-secondary pl-9 focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
          </div>

          {/* Center: primary nav */}
          <nav className="hidden md:flex flex-1 items-center justify-center gap-2">
            <Button variant="ghost" size="lg" asChild className="h-12 w-24 rounded-xl text-primary hover:bg-primary/10">
              <Link to="/">
                <Home className="h-6 w-6" />
              </Link>
            </Button>
            <Button variant="ghost" size="lg" asChild className="h-12 w-24 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary">
              <Link to="/ai/music" aria-label="Music"><Music className="h-6 w-6" /></Link>
            </Button>
            <Button variant="ghost" size="lg" asChild className="h-12 w-24 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary">
              <Link to="/friends" aria-label="Friends"><Users className="h-6 w-6" /></Link>
            </Button>
            <Button variant="ghost" size="lg" asChild className="h-12 w-24 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary">
              <Link to="/watch" aria-label="Watch"><Video className="h-6 w-6" /></Link>
            </Button>
          </nav>

          {/* Right: actions */}
          <div className="flex flex-1 items-center justify-end gap-1">
            <div className="hidden sm:block"><ThemeSwitcher /></div>
            <Sheet open={chatOpen} onOpenChange={setChatOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="secondary"
                  size="icon"
                  className="h-10 w-10 rounded-full hover:bg-primary/15"
                  aria-label="Messages"
                >
                  <MessageCircle className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col">
                <SheetHeader className="border-b border-border p-3">
                  <SheetTitle>Chats</SheetTitle>
                </SheetHeader>
                <div className="flex-1 min-h-0">
                  <SideChat onClose={() => setChatOpen(false)} />
                </div>
              </SheetContent>
            </Sheet>
            <Popover open={notifOpen} onOpenChange={setNotifOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="secondary"
                  size="icon"
                  aria-label="Notifications"
                  className="relative h-10 w-10 rounded-full hover:bg-primary/15 active:scale-95 transition-transform"
                >
                  <Bell className="h-5 w-5" />
                  {unread > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground ring-2 ring-card">
                      {unread > 9 ? "9+" : unread}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-[360px] max-w-[92vw] max-h-[70vh] overflow-y-auto p-0"
              >
                <NotificationsPanel />
              </PopoverContent>
            </Popover>
            {profile && (
              <Link to={`/u/${profile.username}`} className="ml-1">
                <Avatar className="h-9 w-9 border border-border">
                  {profile.avatar_url && <AvatarImage src={profile.avatar_url} />}
                  <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                    {initials(displayName)}
                  </AvatarFallback>
                </Avatar>
              </Link>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={handleSignOut}
              className="hidden h-10 w-10 rounded-full sm:inline-flex"
              title="Sign out"
            >
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 px-0 py-3 sm:px-2 lg:grid-cols-[280px_minmax(0,1fr)_280px] lg:px-4">
        {/* Left sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-20 space-y-1">
            {leftLinks.map((l) => (
              <Link
                key={l.label}
                to={l.to}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium hover:bg-secondary transition-all duration-75 active:scale-[0.97] active:duration-0 touch-manipulation"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-foreground">
                  <l.icon className="h-5 w-5" />
                </span>
                <span className="truncate">{l.label}</span>
              </Link>
            ))}
          </div>
        </aside>

        {/* Main feed */}
        <main className="mx-auto w-full max-w-2xl">
          <Outlet />
        </main>

        {/* Right sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-20 space-y-4">
            <SuggestionsWidget />
            <Card className="p-4">
              <h3 className="mb-3 text-sm font-semibold text-muted-foreground">
                Trending on plus
              </h3>
              <div className="space-y-2">
                {[
                  { tag: "#lofi", posts: "2.4k tracks" },
                  { tag: "#sunsetvibes", posts: "892 posts" },
                  { tag: "#aimusic", posts: "1.1k tracks" },
                  { tag: "#latenight", posts: "534 posts" },
                ].map((t) => (
                  <button
                    key={t.tag}
                    type="button"
                    onClick={() => runSearch(t.tag)}
                    className="w-full text-left cursor-pointer rounded-lg px-2 py-1.5 hover:bg-secondary transition-all duration-75 active:scale-[0.97] active:duration-0 touch-manipulation"
                  >
                    <div className="text-sm font-semibold gradient-text">{t.tag}</div>
                    <div className="text-xs text-muted-foreground">{t.posts}</div>
                  </button>
                ))}
              </div>
            </Card>
          </div>
        </aside>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-50 grid h-16 grid-cols-5 items-center border-t border-border bg-card/95 px-4 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden" aria-label="Primary navigation">
        {[
          { to: "/", icon: Home, label: "Home" },
          { to: "/friends", icon: Users, label: "Friends" },
          { to: "/?compose=1", icon: Plus, label: "Create", create: true },
          { to: "/messages", icon: MessageCircle, label: "Messages" },
          { to: profile?.username ? `/u/${profile.username}` : "/settings", icon: UserIcon, label: "Profile" },
        ].map((item) => (
          <NavLink
            key={item.label}
            to={item.to}
            aria-label={item.label}
            className={({ isActive }) => `mx-auto flex h-11 w-11 items-center justify-center rounded-xl transition-transform active:scale-90 ${item.create ? "-translate-y-3 bg-primary text-primary-foreground shadow-[var(--shadow-glow)] ring-4 ring-background" : isActive ? "text-primary" : "text-muted-foreground"}`}
          >
            <item.icon className={item.create ? "h-7 w-7" : "h-6 w-6"} />
          </NavLink>
        ))}
      </nav>
    </div>
  );
};

export default Layout;