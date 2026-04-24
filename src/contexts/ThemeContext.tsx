import { createContext, useContext, useEffect, useState, ReactNode } from "react";

export type ThemeId = "sunset" | "daybreak" | "midnight" | "forest";

export interface ThemeOption {
  id: ThemeId;
  name: string;
  description: string;
  swatch: string;
}

export const THEMES: ThemeOption[] = [
  {
    id: "sunset",
    name: "Sunset Noir",
    description: "Warm dark with magenta → orange",
    swatch: "linear-gradient(135deg, hsl(330 90% 60%), hsl(18 95% 60%))",
  },
  {
    id: "daybreak",
    name: "Daybreak",
    description: "Bright & airy with coral accents",
    swatch: "linear-gradient(135deg, hsl(348 85% 55%), hsl(18 95% 60%))",
  },
  {
    id: "midnight",
    name: "Midnight",
    description: "Deep blue with electric cyan",
    swatch: "linear-gradient(135deg, hsl(195 95% 55%), hsl(220 90% 65%))",
  },
  {
    id: "forest",
    name: "Forest",
    description: "Earthy green with lime glow",
    swatch: "linear-gradient(135deg, hsl(142 70% 50%), hsl(80 80% 55%))",
  },
];

const STORAGE_KEY = "pulse-theme";
const DEFAULT_THEME: ThemeId = "sunset";

interface ThemeContextValue {
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
  themes: ThemeOption[];
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

const applyTheme = (theme: ThemeId) => {
  if (theme === "sunset") {
    document.documentElement.removeAttribute("data-theme");
  } else {
    document.documentElement.setAttribute("data-theme", theme);
  }
};

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [theme, setThemeState] = useState<ThemeId>(() => {
    if (typeof window === "undefined") return DEFAULT_THEME;
    const saved = localStorage.getItem(STORAGE_KEY) as ThemeId | null;
    return saved && THEMES.some((t) => t.id === saved) ? saved : DEFAULT_THEME;
  });

  useEffect(() => {
    applyTheme(theme);
    localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme: setThemeState, themes: THEMES }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
};