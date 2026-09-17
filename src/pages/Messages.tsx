import { useEffect, useMemo, useState, useCallback } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, MessageCircle, Search, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import ChatWallpaperPicker from "@/components/ChatWallpaperPicker";
import { useChatWallpaper } from "@/lib/chatWallpaper";

const PAGE_SIZE = 100;

interface ProfileLite {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

interface Message {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  created_at: string;
}

interface Conversation {
  partner: ProfileLite;
  last: Message;
}

const initials = (name: string) =>
  name.split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase();

const Messages = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { username: routeUsername } = useParams<{ username?: string }>();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [partner, setPartner] = useState<ProfileLite | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingThread, setLoadingThread] = useState(false);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<ProfileLite[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const { wallpaper, wallpaperId, setWallpaper } = useChatWallpaper();

  // Load conversation list
  const loadConversations = useCallback(async () => {
    if (!user) return;
    const { data: msgs } = await supabase
      .from("messages")
      .select("id, sender_id, recipient_id, content, created_at")
      .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (!msgs) return;

    const byPartner = new Map<string, Message>();
    for (const m of msgs) {
      const pid = m.sender_id === user.id ? m.recipient_id : m.sender_id;
      if (!byPartner.has(pid)) byPartner.set(pid, m);
    }
    const partnerIds = Array.from(byPartner.keys());
    if (partnerIds.length === 0) {
      setConversations([]);
      return;
    }
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url")
      .in("id", partnerIds);
    const profMap = new Map((profiles ?? []).map((p) => [p.id, p as ProfileLite]));
    const list: Conversation[] = partnerIds
      .map((pid) => {
        const p = profMap.get(pid);
        const last = byPartner.get(pid)!;
        return p ? { partner: p, last } : null;
      })
      .filter((x): x is Conversation => !!x);
    setConversations(list);
  }, [user]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Resolve partner from URL
  useEffect(() => {
    if (!routeUsername) {
      setPartner(null);
      setMessages([]);
      return;
    }
    supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url")
      .eq("username", routeUsername)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) {
          toast.error("User not found");
          navigate("/messages");
          return;
        }
        setPartner(data as ProfileLite);
      });
  }, [routeUsername, navigate]);

  const threadFilter = user && partner
    ? `and(sender_id.eq.${user.id},recipient_id.eq.${partner.id}),and(sender_id.eq.${partner.id},recipient_id.eq.${user.id})`
    : "";

  // Load newest page of the thread when partner changes
  useEffect(() => {
    if (!user || !partner) return;
    setLoadingThread(true);
    setHasMore(false);
    supabase
      .from("messages")
      .select("id, sender_id, recipient_id, content, created_at")
      .or(threadFilter)
      .order("created_at", { ascending: false })
      .limit(PAGE_SIZE)
      .then(({ data }) => {
        setMessages(((data ?? []) as Message[]).slice().reverse());
        setHasMore((data ?? []).length === PAGE_SIZE);
        setLoadingThread(false);
      });
  }, [user, partner, threadFilter]);

  const loadOlder = useCallback(async () => {
    if (!user || !partner || !messages.length || loadingOlder) return;
    setLoadingOlder(true);
    const oldest = [...messages].sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
    const { data } = await supabase
      .from("messages")
      .select("id, sender_id, recipient_id, content, created_at")
      .or(threadFilter)
      .lt("created_at", oldest.created_at)
      .order("created_at", { ascending: false })
      .limit(PAGE_SIZE);
    setMessages((prev) => [...((data ?? []) as Message[]).slice().reverse(), ...prev]);
    setHasMore((data ?? []).length === PAGE_SIZE);
    setLoadingOlder(false);
  }, [user, partner, messages, loadingOlder, threadFilter]);

  // Realtime subscription for incoming messages
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("messages-rt")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const m = payload.new as Message;
          if (m.sender_id !== user.id && m.recipient_id !== user.id) return;
          // append to thread if relevant
          if (
            partner &&
            ((m.sender_id === user.id && m.recipient_id === partner.id) ||
              (m.sender_id === partner.id && m.recipient_id === user.id))
          ) {
            setMessages((prev) => (prev.find((x) => x.id === m.id) ? prev : [...prev, m]));
          }
          loadConversations();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, partner, loadConversations]);

  // Search users to start a new chat
  useEffect(() => {
    const q = search.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`)
        .neq("id", user?.id ?? "")
        .limit(8);
      setSearchResults((data ?? []) as ProfileLite[]);
    }, 200);
    return () => clearTimeout(t);
  }, [search, user]);

  const send = async () => {
    const text = draft.trim();
    if (!user || !partner || !text) return;
    setSending(true);
    const { error } = await supabase.from("messages").insert({
      sender_id: user.id,
      recipient_id: partner.id,
      content: text.slice(0, 5000),
    });
    setSending(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setDraft("");
  };

  const partnerName = partner?.display_name || partner?.username || "";

  const sortedMessages = useMemo(
    () => [...messages].sort((a, b) => a.created_at.localeCompare(b.created_at)),
    [messages],
  );

  return (
    <Card className="overflow-hidden shadow-[var(--shadow-card)]">
      <div className="grid h-[calc(100vh-7rem)] grid-cols-1 md:grid-cols-[280px_1fr]">
        {/* Conversations list */}
        <aside className={`${partner ? "hidden md:flex" : "flex"} flex-col border-r border-border`}>
          <div className="border-b border-border p-3">
            <h2 className="mb-2 text-lg font-bold">Chats</h2>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search people"
                className="h-9 rounded-full border-0 bg-secondary pl-9 focus-visible:ring-1"
              />
            </div>
          </div>
          <ScrollArea className="flex-1">
            {searchResults.length > 0 && (
              <div className="border-b border-border p-2">
                <div className="px-2 py-1 text-xs font-semibold uppercase text-muted-foreground">
                  People
                </div>
                {searchResults.map((p) => (
                  <Link
                    key={p.id}
                    to={`/messages/${p.username}`}
                    onClick={() => {
                      setSearch("");
                      setSearchResults([]);
                    }}
                    className="flex items-center gap-3 rounded-lg p-2 hover:bg-secondary"
                  >
                    <Avatar className="h-9 w-9">
                      {p.avatar_url && <AvatarImage src={p.avatar_url} />}
                      <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                        {initials(p.display_name || p.username)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">
                        {p.display_name || p.username}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">@{p.username}</div>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {conversations.length === 0 && searchResults.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                No conversations yet. Search for someone to start a chat.
              </div>
            ) : (
              <div className="p-2">
                {conversations.map((c) => {
                  const isActive = partner?.id === c.partner.id;
                  const name = c.partner.display_name || c.partner.username;
                  const isMine = c.last.sender_id === user?.id;
                  return (
                    <Link
                      key={c.partner.id}
                      to={`/messages/${c.partner.username}`}
                      className={`flex items-center gap-3 rounded-lg p-2 ${
                        isActive ? "bg-secondary" : "hover:bg-secondary"
                      }`}
                    >
                      <Avatar className="h-11 w-11">
                        {c.partner.avatar_url && <AvatarImage src={c.partner.avatar_url} />}
                        <AvatarFallback className="bg-primary text-primary-foreground">
                          {initials(name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold">{name}</span>
                          <span className="shrink-0 text-[11px] text-muted-foreground">
                            {formatDistanceToNow(new Date(c.last.created_at), { addSuffix: false })}
                          </span>
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {isMine ? "You: " : ""}
                          {c.last.content}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </ScrollArea>
        </aside>

        {/* Thread */}
        <section className={`${partner ? "flex" : "hidden md:flex"} flex-col`}>
          {!partner ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center text-muted-foreground">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary">
                <MessageCircle className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-lg font-semibold text-foreground">Your messages</h3>
              <p className="max-w-xs text-sm">
                Pick a conversation, or search for someone to start a new chat.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b border-border p-3">
                <button
                  className="md:hidden text-sm text-primary"
                  onClick={() => navigate("/messages")}
                >
                  ←
                </button>
                <Link to={`/u/${partner.username}`} className="flex items-center gap-3">
                  <Avatar className="h-10 w-10">
                    {partner.avatar_url && <AvatarImage src={partner.avatar_url} />}
                    <AvatarFallback className="bg-primary text-primary-foreground">
                      {initials(partnerName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{partnerName}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      @{partner.username}
                    </div>
                  </div>
                </Link>
                <div className="ml-auto">
                  <ChatWallpaperPicker value={wallpaperId} onChange={setWallpaper} />
                </div>
              </div>

              <ScrollArea className="flex-1" style={{ background: wallpaper.css }}>
                <div className="space-y-2 p-4">
                  {hasMore && !loadingThread && (
                    <div className="flex justify-center pb-1">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={loadOlder}
                        disabled={loadingOlder}
                        className="rounded-full text-xs"
                      >
                        {loadingOlder && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
                        Load older messages
                      </Button>
                    </div>
                  )}
                  {loadingThread ? (
                    <div className="flex justify-center py-8">
                      <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                    </div>
                  ) : sortedMessages.length === 0 ? (
                    <div className="py-10 text-center text-sm text-muted-foreground">
                      Say hi to {partnerName} 👋
                    </div>
                  ) : (
                    sortedMessages.map((m, i) => {
                      const mine = m.sender_id === user?.id;
                      const prev = sortedMessages[i - 1];
                      const grouped = prev && prev.sender_id === m.sender_id;
                      return (
                        <div
                          key={m.id}
                          className={`flex ${mine ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[75%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2 text-[15px] ${
                              mine
                                ? "bg-primary text-primary-foreground rounded-br-sm"
                                : "bg-secondary text-foreground rounded-bl-sm"
                            } ${grouped ? "mt-0.5" : "mt-2"}`}
                          >
                            {m.content}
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
                  send();
                }}
                className="flex items-center gap-2 border-t border-border p-3"
              >
                <Input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value.slice(0, 5000))}
                  placeholder={`Message ${partnerName}`}
                  className="h-11 rounded-full border-0 bg-secondary px-4 focus-visible:ring-1"
                />
                <Button
                  type="submit"
                  size="icon"
                  disabled={!draft.trim() || sending}
                  className="h-11 w-11 shrink-0 rounded-full"
                >
                  <Send className="h-5 w-5" />
                </Button>
              </form>
            </>
          )}
        </section>
      </div>
    </Card>
  );
};

export default Messages;