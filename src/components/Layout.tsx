import { Outlet, Link, useNavigate } from "react-router-dom";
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
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import SuggestionsWidget from "@/components/SuggestionsWidget";
import DiscoverRail from "@/components/DiscoverRail";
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

  const displayName = profile?.display_name || profile?.username || "You";
  const profileTo = profile?.username ? `/u/${profile.username}` : "#";
  const leftLinks = [
    { icon: UserIcon, label: displayName, to: profileTo },
    { icon: Users, label: "Friends", to: "/friends" },
    { icon: Music, label: "Music", to: "/ai/music" },
    { icon: Store, label: "Marketplace", to: "/marketplace" },
    { icon: Video, label: "Watch", to: "/watch" },
    { icon: Bookmark, label: "Saved", to: "/saved" },
    { icon: Calendar, label: "Events", to: "/events" },
    { icon: SettingsIcon, label: "Settings", to: "/settings" },
  ];
  const bottomLinks = [
    { icon: Home, label: "Home", to: "/" },
    { icon: Music, label: "Music", to: "/ai/music" },
    { icon: Users, label: "Friends", to: "/friends" },
    { icon: Video, label: "Watch", to: "/watch" },
    { icon: UserIcon, label: "You", to: profileTo },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80 shadow-[var(--shadow-card)]">
        <div className="mx-auto flex h-14 items-center justify-between gap-2 px-4">
          {/* Left: logo + search */}
          <div className="flex flex-1 items-center gap-2">
            <Link
              to="/"
              className="group flex items-center gap-2"
              aria-label="plus home"
            >
              <span className="text-xl font-black tracking-tight gradient-text font-display">
                plus
              </span>
            </Link>
            <div className="relative hidden sm:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search people, music, posts…"
                className="h-9 w-64 rounded-full border border-border bg-secondary pl-9 focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
          </div>

          {/* Center: primary nav */}
          <nav className="hidden md:flex flex-1 items-center justify-center gap-1">
            <Button variant="ghost" size="icon" asChild className="h-10 w-10 rounded-lg text-primary hover:bg-primary/10">
              <Link to="/" aria-label="Home">
                <Home className="h-5 w-5" />
              </Link>
            </Button>
            <Button variant="ghost" size="icon" asChild className="h-10 w-10 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary">
              <Link to="/ai/music" aria-label="Music"><Music className="h-5 w-5" /></Link>
            </Button>
            <Button variant="ghost" size="icon" asChild className="h-10 w-10 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary">
              <Link to="/friends" aria-label="Friends"><Users className="h-5 w-5" /></Link>
            </Button>
            <Button variant="ghost" size="icon" asChild className="h-10 w-10 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary">
              <Link to="/watch" aria-label="Watch"><Video className="h-5 w-5" /></Link>
            </Button>
          </nav>

          {/* Right: actions */}
          <div className="flex flex-1 items-center justify-end gap-1">
            <ThemeSwitcher />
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
              <Link to={`/u/${profile.username}`} className="ml-1 hidden sm:block">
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
              className="hidden sm:inline-flex h-10 w-10 rounded-full"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-2 py-4 pb-24 lg:grid-cols-[260px_minmax(0,1fr)_300px] lg:px-4 lg:pb-4">
        {/* Left sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-20 space-y-1">
            {leftLinks.map((l) => (
              <Link
                key={l.label}
                to={l.to}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium hover:bg-secondary transition-all duration-100 active:scale-[0.97] active:duration-0 touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary text-foreground">
                  <l.icon className="h-5 w-5" />
                </span>
                <span className="truncate">{l.label}</span>
              </Link>
            ))}
          </div>
        </aside>

        {/* Main feed */}
        <main className="mx-auto w-full max-w-3xl">
          <Outlet />
        </main>

        {/* Right sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-20 space-y-4">
            <SuggestionsWidget />
            <DiscoverRail />
          </div>
        </aside>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85 lg:hidden"
        aria-label="Primary"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {bottomLinks.map((l) => (
            <Link
              key={l.label}
              to={l.to}
              className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-muted-foreground transition-colors duration-100 hover:text-foreground active:bg-secondary/60 touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <l.icon className="h-5 w-5" />
              <span>{l.label}</span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
};

export default Layout;
