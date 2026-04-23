import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Loader2, Check, X, AtSign, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const HANDLE_RE = /^[a-z0-9_]{3,20}$/;
const RESERVED = new Set([
  "admin", "root", "support", "help", "about", "auth", "login",
  "signup", "settings", "profile", "messages", "feed", "explore",
  "pulse", "api", "user", "users", "me",
]);

type Status =
  | { kind: "idle" }
  | { kind: "invalid"; reason: string }
  | { kind: "checking" }
  | { kind: "available" }
  | { kind: "taken" };

interface Props {
  value: string;
  onChange: (v: string) => void;
  /** Username to ignore when checking (for "edit my handle" flows) */
  excludeUsername?: string;
  onValidityChange?: (valid: boolean) => void;
  autoFocus?: boolean;
  /** Optional seed (e.g. email local part / display name) for suggestions */
  seed?: string;
}

const normalize = (raw: string) =>
  raw.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20);

const validate = (v: string): Status | null => {
  if (!v) return { kind: "idle" };
  if (v.length < 3) return { kind: "invalid", reason: "Must be at least 3 characters" };
  if (v.length > 20) return { kind: "invalid", reason: "Must be 20 characters or fewer" };
  if (!HANDLE_RE.test(v)) return { kind: "invalid", reason: "Use letters, numbers, and underscores only" };
  if (RESERVED.has(v)) return { kind: "invalid", reason: "This handle is reserved" };
  return null;
};

const buildSuggestions = (base: string): string[] => {
  const clean = normalize(base) || "user";
  const trimmed = clean.slice(0, 14);
  const year = new Date().getFullYear() % 100;
  const candidates = new Set<string>([
    `${trimmed}_${Math.floor(Math.random() * 90 + 10)}`,
    `${trimmed}${Math.floor(Math.random() * 900 + 100)}`,
    `${trimmed}_${year}`,
    `the_${trimmed}`,
    `${trimmed}.live`.replace(/\./g, "_"),
    `real_${trimmed}`,
    `${trimmed}_hq`,
    `${trimmed}_xo`,
  ]);
  return Array.from(candidates).filter((c) => HANDLE_RE.test(c)).slice(0, 6);
};

const HandlePicker = ({
  value,
  onChange,
  excludeUsername,
  onValidityChange,
  autoFocus,
  seed,
}: Props) => {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [availableSuggestions, setAvailableSuggestions] = useState<string[]>([]);
  const debounceRef = useRef<number | undefined>(undefined);
  const reqIdRef = useRef(0);

  // Notify parent about validity (only "available" or unchanged-existing counts)
  useEffect(() => {
    onValidityChange?.(status.kind === "available");
  }, [status, onValidityChange]);

  // Generate base suggestions from a seed when provided
  const baseSuggestions = useMemo(
    () => (seed ? buildSuggestions(seed) : []),
    [seed],
  );

  // Validate + check availability with debounce
  useEffect(() => {
    const v = value;
    const local = validate(v);
    if (local) {
      setStatus(local);
      setSuggestions([]);
      return;
    }
    // If unchanged from current owner, treat as available
    if (excludeUsername && v === excludeUsername) {
      setStatus({ kind: "available" });
      setSuggestions([]);
      return;
    }

    setStatus({ kind: "checking" });
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    const myReqId = ++reqIdRef.current;
    debounceRef.current = window.setTimeout(async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("username")
        .eq("username", v)
        .maybeSingle();
      if (myReqId !== reqIdRef.current) return; // stale
      if (error) {
        setStatus({ kind: "invalid", reason: "Couldn't verify — try again" });
        return;
      }
      if (data) {
        setStatus({ kind: "taken" });
        setSuggestions(buildSuggestions(v));
      } else {
        setStatus({ kind: "available" });
        setSuggestions([]);
      }
    }, 350);

    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [value, excludeUsername]);

  // Filter suggestions to only the available ones
  useEffect(() => {
    const candidates = suggestions.length ? suggestions : baseSuggestions;
    if (candidates.length === 0) {
      setAvailableSuggestions([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("username")
        .in("username", candidates);
      if (cancelled) return;
      const taken = new Set((data ?? []).map((r) => r.username));
      setAvailableSuggestions(candidates.filter((c) => !taken.has(c)).slice(0, 4));
    })();
    return () => {
      cancelled = true;
    };
  }, [suggestions, baseSuggestions]);

  const indicator = () => {
    switch (status.kind) {
      case "checking":
        return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />;
      case "available":
        return <Check className="h-4 w-4 text-[hsl(140_60%_50%)]" />;
      case "taken":
      case "invalid":
        return <X className="h-4 w-4 text-destructive" />;
      default:
        return null;
    }
  };

  const helperText = () => {
    switch (status.kind) {
      case "available":
        return (
          <span className="text-[hsl(140_60%_55%)]">
            @{value} is available
          </span>
        );
      case "taken":
        return <span className="text-destructive">@{value} is already taken</span>;
      case "invalid":
        return <span className="text-destructive">{status.reason}</span>;
      case "checking":
        return <span className="text-muted-foreground">Checking availability…</span>;
      default:
        return (
          <span className="text-muted-foreground">
            3–20 characters · letters, numbers, underscores
          </span>
        );
    }
  };

  const showSuggestions = availableSuggestions.length > 0 &&
    (status.kind === "taken" || status.kind === "idle" || status.kind === "invalid");

  return (
    <div className="space-y-2">
      <div className="relative">
        <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => onChange(normalize(e.target.value))}
          placeholder="yourhandle"
          spellCheck={false}
          autoComplete="off"
          className={cn(
            "h-12 pl-9 pr-10 lowercase",
            status.kind === "available" && "border-[hsl(140_60%_45%)] focus-visible:ring-[hsl(140_60%_45%)]",
            (status.kind === "taken" || status.kind === "invalid") && "border-destructive focus-visible:ring-destructive",
          )}
        />
        <div className="absolute right-3 top-1/2 -translate-y-1/2">
          {indicator()}
        </div>
      </div>

      <div className="px-1 text-xs">{helperText()}</div>

      {showSuggestions && (
        <div className="rounded-xl border border-border bg-secondary/40 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Try one of these
          </div>
          <div className="flex flex-wrap gap-2">
            {availableSuggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onChange(s)}
                className="group rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium transition-colors hover:border-primary hover:bg-primary/10 hover:text-primary"
              >
                @{s}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default HandlePicker;