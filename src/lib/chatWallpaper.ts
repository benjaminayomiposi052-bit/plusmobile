import { useCallback, useEffect, useState } from "react";

export interface Wallpaper {
  id: string;
  name: string;
  /** CSS background value. Uses theme tokens so it adapts to the active theme. */
  css: string;
  /** true when bubbles need extra contrast over a busy background */
  vivid?: boolean;
}

export const WALLPAPERS: Wallpaper[] = [
  { id: "default", name: "Default", css: "hsl(var(--background))" },
  { id: "paper", name: "Paper", css: "hsl(var(--secondary))" },
  {
    id: "aurora",
    name: "Aurora",
    css: "linear-gradient(160deg, hsl(var(--primary) / 0.22), hsl(var(--accent) / 0.18) 45%, hsl(var(--background)))",
  },
  {
    id: "sunset",
    name: "Sunset",
    css: "linear-gradient(180deg, hsl(24 90% 60% / 0.25), hsl(330 80% 60% / 0.18) 55%, hsl(var(--background)))",
    vivid: true,
  },
  {
    id: "ocean",
    name: "Ocean",
    css: "linear-gradient(180deg, hsl(200 85% 55% / 0.25), hsl(220 80% 45% / 0.18) 60%, hsl(var(--background)))",
    vivid: true,
  },
  {
    id: "forest",
    name: "Forest",
    css: "linear-gradient(180deg, hsl(150 60% 40% / 0.25), hsl(170 50% 35% / 0.15) 60%, hsl(var(--background)))",
    vivid: true,
  },
  {
    id: "midnight",
    name: "Midnight",
    css: "linear-gradient(180deg, hsl(250 45% 25% / 0.45), hsl(260 40% 15% / 0.35) 60%, hsl(var(--background)))",
    vivid: true,
  },
  {
    id: "bubbles",
    name: "Bubbles",
    css: "radial-gradient(circle at 20% 20%, hsl(var(--primary) / 0.18) 0 12%, transparent 13%), radial-gradient(circle at 70% 60%, hsl(var(--accent) / 0.18) 0 10%, transparent 11%), radial-gradient(circle at 40% 85%, hsl(var(--primary) / 0.12) 0 8%, transparent 9%), hsl(var(--background))",
  },
];

const KEY = "plus.chat.wallpaper";

export const getWallpaper = (id: string) =>
  WALLPAPERS.find((w) => w.id === id) ?? WALLPAPERS[0];

export function useChatWallpaper() {
  const [id, setId] = useState<string>(() => {
    if (typeof window === "undefined") return "default";
    return localStorage.getItem(KEY) ?? "default";
  });

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY && e.newValue) setId(e.newValue);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const set = useCallback((next: string) => {
    setId(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  return { wallpaper: getWallpaper(id), wallpaperId: id, setWallpaper: set };
}
