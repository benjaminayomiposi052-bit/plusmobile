import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export type CardId =
  | "quick"
  | "notifications"
  | "handle"
  | "theme"
  | "suggestions"
  | "trending";

export const ALL_CARDS: CardId[] = [
  "quick",
  "notifications",
  "handle",
  "theme",
  "suggestions",
  "trending",
];

interface Prefs {
  pinned: CardId[];
  order: CardId[];
  theme: string | null;
}

const EMPTY: Prefs = { pinned: [], order: [], theme: null };

/**
 * Sync Settings layout preferences (pinned cards, order, theme)
 * with the user_preferences table so they follow the user across devices.
 */
export const useSettingsPrefs = () => {
  const { user } = useAuth();
  const [prefs, setPrefs] = useState<Prefs>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const saveTimer = useRef<number | null>(null);

  // Load on auth
  useEffect(() => {
    if (!user) {
      setPrefs(EMPTY);
      setLoaded(true);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("user_preferences")
        .select("pinned_cards, card_order, theme")
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled) return;
      setPrefs({
        pinned: ((data?.pinned_cards ?? []) as string[]).filter((c): c is CardId =>
          (ALL_CARDS as string[]).includes(c),
        ),
        order: ((data?.card_order ?? []) as string[]).filter((c): c is CardId =>
          (ALL_CARDS as string[]).includes(c),
        ),
        theme: data?.theme ?? null,
      });
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Debounced upsert to backend
  const persist = useCallback(
    (next: Prefs) => {
      if (!user) return;
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(async () => {
        await supabase.from("user_preferences").upsert(
          {
            user_id: user.id,
            pinned_cards: next.pinned,
            card_order: next.order,
            theme: next.theme,
          },
          { onConflict: "user_id" },
        );
      }, 350);
    },
    [user],
  );

  const update = useCallback(
    (patch: Partial<Prefs>) => {
      setPrefs((curr) => {
        const next = { ...curr, ...patch };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const togglePin = useCallback(
    (id: CardId) => {
      setPrefs((curr) => {
        const isPinned = curr.pinned.includes(id);
        const pinned = isPinned
          ? curr.pinned.filter((c) => c !== id)
          : [...curr.pinned, id];
        const next = { ...curr, pinned };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  /** Returns the CardId list ordered with pinned first, then any saved order, then defaults. */
  const orderedCards = useCallback((): CardId[] => {
    const seen = new Set<CardId>();
    const out: CardId[] = [];
    for (const id of prefs.pinned) if (!seen.has(id)) (seen.add(id), out.push(id));
    for (const id of prefs.order) if (!seen.has(id)) (seen.add(id), out.push(id));
    for (const id of ALL_CARDS) if (!seen.has(id)) (seen.add(id), out.push(id));
    return out;
  }, [prefs]);

  return {
    prefs,
    loaded,
    isPinned: (id: CardId) => prefs.pinned.includes(id),
    togglePin,
    setTheme: (theme: string) => update({ theme }),
    orderedCards,
  };
};