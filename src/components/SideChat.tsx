import { useEffect, useState, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, Search, ArrowLeft } from "lucide-react";
import { toast } from "sonner";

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

const SideChat = ({ onClose }: { onClose?: () => void }) => {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [partner, setPartner] = useState<ProfileLite | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<ProfileLite[]>([]);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadConversations = useCallback(async () => {
    if (!user) return;
    const { data: msgs } = await supabase
      .from("messages")
      .select("id, sender_id, recipient_id, content, created_at")
      .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
      .order("created_at", { ascending: false })
      .limit(200);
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

  useEffect(() => {
    if (!user || !partner) return;
    supabase
      .from("messages")
      .select("id, sender_id, recipient_id, content, created_at")
      .or(
        `and(sender_id.eq.${user.id},recipient_id.eq.${partner.id}),and(sender_id.eq.${partner.id},recipient_id.eq.${user.id})`,
      )
      .order("created_at", { ascending: true })
      .limit(500)
      .then(({ data }) => setMessages((data ?? []) as Message[]));
  }, [user, partner]);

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
      content: text.slice(0, 2000),
    });
    setSending(false);
    if (error) return toast.error(error.message);
    setDraft("");
  };

  if (partner) {
    const partnerName = partner.display_name || partner.username;
    return (
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-2 border-b border-border p-3">
          <Button variant="ghost" size="icon" onClick={() => setPartner(null)} className="h-8 w-8">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Avatar className="h-9 w-9">
            {partner.avatar_url && <AvatarImage src={partner.avatar_url} />}
            <AvatarFallback className="bg-primary text-primary-foreground text-sm">
              {initials(partnerName)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{partnerName}</div>
            <div className="truncate text-[11px] text-muted-foreground">@{partner.username}</div>
          </div>
        </div>
        <ScrollArea className="flex-1 bg-background">
          <div className="space-y-2 p-3">
            {messages.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">
                Say hi to {partnerName} 👋
              </div>
            ) : (
              messages.map((m) => {
                const mine = m.sender_id === user?.id;
                return (
                  <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-3 py-1.5 text-sm ${
                        mine
                          ? "bg-primary text-primary-foreground rounded-br-sm"
                          : "bg-secondary text-foreground rounded-bl-sm"
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>
        </ScrollArea>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="flex items-center gap-2 border-t border-border p-2"
        >
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, 2000))}
            placeholder="Message"
            className="h-10 rounded-full border-0 bg-secondary px-4 focus-visible:ring-1"
          />
          <Button type="submit" size="icon" disabled={!draft.trim() || sending} className="h-10 w-10 shrink-0 rounded-full">
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border p-3">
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
          <div className="p-6 text-center text-sm text-muted-foreground">
            No conversations yet. Search for someone to start a chat.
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
                  className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-secondary"
                >
                  <Avatar className="h-10 w-10">
                    {c.partner.avatar_url && <AvatarImage src={c.partner.avatar_url} />}
                    <AvatarFallback className="bg-primary text-primary-foreground">
                      {initials(name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{name}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {isMine ? "You: " : ""}{c.last.content}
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

export default SideChat;