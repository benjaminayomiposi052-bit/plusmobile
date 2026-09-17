import { useEffect, useState, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, Search, ArrowLeft, Phone, Video, Info, Smile, Image as ImageIcon, ThumbsUp, Edit, PenSquare, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNowStrict } from "date-fns";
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

const groupByDay = (msgs: Message[]) => {
  const groups: { key: string; items: Message[] }[] = [];
  for (const m of msgs) {
    const d = new Date(m.created_at);
    const key = d.toDateString();
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(m);
    else groups.push({ key, items: [m] });
  }
  return groups;
};

const shortTime = (iso: string) => {
  try {
    return formatDistanceToNowStrict(new Date(iso), { addSuffix: false })
      .replace(" minutes", "m")
      .replace(" minute", "m")
      .replace(" hours", "h")
      .replace(" hour", "h")
      .replace(" days", "d")
      .replace(" day", "d")
      .replace(" seconds", "s")
      .replace(" second", "s");
  } catch {
    return "";
  }
};

const SideChat = ({ onClose }: { onClose?: () => void }) => {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [partner, setPartner] = useState<ProfileLite | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<ProfileLite[]>([]);
  const [sending, setSending] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const { wallpaper, wallpaperId, setWallpaper } = useChatWallpaper();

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
    if (!partnerIds.length) return setConversations([]);
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url")
      .in("id", partnerIds);
    const profMap = new Map((profiles ?? []).map((p) => [p.id, p as ProfileLite]));
    setConversations(
      partnerIds
        .map((pid) => {
          const p = profMap.get(pid);
          return p ? { partner: p, last: byPartner.get(pid)! } : null;
        })
        .filter((x): x is Conversation => !!x),
    );
  }, [user]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const threadFilter = user && partner
    ? `and(sender_id.eq.${user.id},recipient_id.eq.${partner.id}),and(sender_id.eq.${partner.id},recipient_id.eq.${user.id})`
    : "";

  useEffect(() => {
    if (!user || !partner) return;
    setHasMore(false);
    supabase
      .from("messages")
      .select("id, sender_id, recipient_id, content, created_at")
      .or(threadFilter)
      .order("created_at", { ascending: false })
      .limit(PAGE_SIZE)
      .then(({ data }) => {
        const rows = ((data ?? []) as Message[]).slice().reverse();
        setMessages(rows);
        setHasMore((data ?? []).length === PAGE_SIZE);
      });
  }, [user, partner, threadFilter]);

  const loadOlder = useCallback(async () => {
    if (!user || !partner || !messages.length || loadingOlder) return;
    setLoadingOlder(true);
    const { data } = await supabase
      .from("messages")
      .select("id, sender_id, recipient_id, content, created_at")
      .or(threadFilter)
      .lt("created_at", messages[0].created_at)
      .order("created_at", { ascending: false })
      .limit(PAGE_SIZE);
    const rows = ((data ?? []) as Message[]).slice().reverse();
    setMessages((prev) => [...rows, ...prev]);
    setHasMore((data ?? []).length === PAGE_SIZE);
    setLoadingOlder(false);
  }, [user, partner, messages, loadingOlder, threadFilter]);

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("side-chat-rt")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const m = payload.new as Message;
          if (m.sender_id !== user.id && m.recipient_id !== user.id) return;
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

  useEffect(() => {
    if (loadingOlder) return;
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    const q = search.trim();
    if (!q) return setResults([]);
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`)
        .neq("id", user?.id ?? "")
        .limit(8);
      setResults((data ?? []) as ProfileLite[]);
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
    if (error) return toast.error(error.message);
    setDraft("");
  };

  if (partner) {
    const partnerName = partner.display_name || partner.username;
    const grouped = groupByDay(messages);
    return (
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-2 border-b border-border bg-card px-2 py-2">
          <Button variant="ghost" size="icon" onClick={() => setPartner(null)} className="h-9 w-9 text-primary">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <Link to={`/u/${partner.username}`} className="flex min-w-0 flex-1 items-center gap-2 rounded-lg p-1 hover:bg-secondary">
            <div className="relative">
              <Avatar className="h-9 w-9">
                {partner.avatar_url && <AvatarImage src={partner.avatar_url} />}
                <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                  {initials(partnerName)}
                </AvatarFallback>
              </Avatar>
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-card" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{partnerName}</div>
              <div className="truncate text-[11px] text-muted-foreground">Active now</div>
            </div>
          </Link>
          <Button variant="ghost" size="icon" className="h-9 w-9 text-primary active:scale-95 transition-transform"><Phone className="h-5 w-5" /></Button>
          <Button variant="ghost" size="icon" className="h-9 w-9 text-primary active:scale-95 transition-transform"><Video className="h-5 w-5" /></Button>
          <ChatWallpaperPicker value={wallpaperId} onChange={setWallpaper} />
          <Button variant="ghost" size="icon" className="h-9 w-9 text-primary active:scale-95 transition-transform"><Info className="h-5 w-5" /></Button>
        </div>
        <ScrollArea className="flex-1" style={{ background: wallpaper.css }}>
          <div className="space-y-1 px-3 py-4">
            {hasMore && (
              <div className="flex justify-center pb-2">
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
            {messages.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-12 text-center">
                <Avatar className="h-20 w-20">
                  {partner.avatar_url && <AvatarImage src={partner.avatar_url} />}
                  <AvatarFallback className="bg-primary text-primary-foreground text-xl">
                    {initials(partnerName)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <div className="font-semibold">{partnerName}</div>
                  <div className="text-xs text-muted-foreground">@{partner.username}</div>
                </div>
                <Button asChild size="sm" variant="secondary"><Link to={`/u/${partner.username}`}>View profile</Link></Button>
              </div>
            ) : (
              grouped.map((g) => (
                <div key={g.key} className="space-y-1">
                  <div className="py-2 text-center text-[11px] font-medium text-muted-foreground">
                    {new Date(g.key).toLocaleDateString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}
                  </div>
                  {g.items.map((m, idx) => {
                    const mine = m.sender_id === user?.id;
                    const prev = g.items[idx - 1];
                    const next = g.items[idx + 1];
                    const sameAsPrev = prev && prev.sender_id === m.sender_id;
                    const sameAsNext = next && next.sender_id === m.sender_id;
                    const showAvatar = !mine && !sameAsNext;
                    const radius = mine
                      ? cnRadius(sameAsPrev, sameAsNext, true)
                      : cnRadius(sameAsPrev, sameAsNext, false);
                    return (
                      <div key={m.id} className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"} ${sameAsPrev ? "mt-0.5" : "mt-1.5"}`}>
                        {!mine && (
                          showAvatar ? (
                            <Avatar className="h-6 w-6">
                              {partner.avatar_url && <AvatarImage src={partner.avatar_url} />}
                              <AvatarFallback className="bg-primary text-primary-foreground text-[10px]">
                                {initials(partnerName)}
                              </AvatarFallback>
                            </Avatar>
                          ) : (
                            <div className="h-6 w-6 shrink-0" />
                          )
                        )}
                        <div
                          title={new Date(m.created_at).toLocaleString()}
                          className={`max-w-[75%] whitespace-pre-wrap break-words px-3 py-2 text-[15px] leading-snug ${radius} ${
                            mine
                              ? "bg-primary text-primary-foreground"
                              : "bg-secondary text-foreground"
                          }`}
                        >
                          {m.content}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>
        </ScrollArea>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="flex items-center gap-1 border-t border-border bg-card p-2"
        >
          <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-primary"><ImageIcon className="h-5 w-5" /></Button>
          <div className="relative flex-1">
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value.slice(0, 5000))}
              placeholder="Aa"
              className="h-10 rounded-full border-0 bg-secondary pl-4 pr-10 focus-visible:ring-1"
            />
            <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2 rounded-full text-primary">
              <Smile className="h-5 w-5" />
            </Button>
          </div>
          {draft.trim() ? (
            <Button type="submit" size="icon" disabled={sending} className="h-10 w-10 shrink-0 rounded-full">
              <Send className="h-4 w-4" />
            </Button>
          ) : (
            <Button type="button" variant="ghost" size="icon" className="h-10 w-10 shrink-0 rounded-full text-primary">
              <ThumbsUp className="h-5 w-5" />
            </Button>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-3 border-b border-border bg-card p-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold">Chats</h2>
          <Button variant="secondary" size="icon" className="h-9 w-9 rounded-full"><PenSquare className="h-4 w-4" /></Button>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Messenger"
            className="h-10 rounded-full border-0 bg-secondary pl-9 focus-visible:ring-1"
          />
        </div>
      </div>
      <ScrollArea className="flex-1">
        {results.length > 0 && (
          <div className="border-b border-border p-2">
            <div className="px-2 py-1 text-xs font-semibold uppercase text-muted-foreground">People</div>
            {results.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => { setPartner(p); setSearch(""); setResults([]); }}
                className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-secondary"
              >
                <Avatar className="h-9 w-9">
                  {p.avatar_url && <AvatarImage src={p.avatar_url} />}
                  <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                    {initials(p.display_name || p.username)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{p.display_name || p.username}</div>
                  <div className="truncate text-xs text-muted-foreground">@{p.username}</div>
                </div>
              </button>
            ))}
          </div>
        )}
        {conversations.length === 0 && results.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-10 text-center text-sm text-muted-foreground">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary">
              <Edit className="h-6 w-6" />
            </div>
            <div className="font-semibold text-foreground">No messages yet</div>
            <div>Search for someone to start a chat.</div>
          </div>
        ) : (
          <div className="p-2">
            {conversations.map((c) => {
              const name = c.partner.display_name || c.partner.username;
              const isMine = c.last.sender_id === user?.id;
              return (
                <button
                  key={c.partner.id}
                  type="button"
                  onClick={() => setPartner(c.partner)}
                  className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-secondary"
                >
                  <div className="relative">
                    <Avatar className="h-12 w-12">
                      {c.partner.avatar_url && <AvatarImage src={c.partner.avatar_url} />}
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        {initials(name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-card" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{name}</div>
                    <div className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                      <span className="truncate">{isMine ? "You: " : ""}{c.last.content}</span>
                      <span aria-hidden>·</span>
                      <span className="shrink-0">{shortTime(c.last.created_at)}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </ScrollArea>
      <div className="border-t border-border p-2">
        <Button asChild variant="ghost" size="sm" className="w-full" onClick={onClose}>
          <Link to="/messages">Open full Messages</Link>
        </Button>
      </div>
    </div>
  );
};

function cnRadius(sameAsPrev: boolean | undefined, sameAsNext: boolean | undefined, mine: boolean) {
  // Facebook Messenger style: bubbles in a streak share square corners
  if (mine) {
    const tr = sameAsPrev ? "rounded-tr-md" : "rounded-tr-2xl";
    const br = sameAsNext ? "rounded-br-md" : "rounded-br-2xl";
    return `rounded-l-2xl ${tr} ${br}`;
  }
  const tl = sameAsPrev ? "rounded-tl-md" : "rounded-tl-2xl";
  const bl = sameAsNext ? "rounded-bl-md" : "rounded-bl-2xl";
  return `rounded-r-2xl ${tl} ${bl}`;
}

export default SideChat;