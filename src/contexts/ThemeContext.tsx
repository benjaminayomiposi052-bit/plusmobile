import { createContext, useContext, useEffect, useState, ReactNode } from "react";

export type ThemeId =
  | "sunset"
  | "daybreak"
  | "midnight"
  | "forest"
  | "lavender"
  | "ocean"
  | "rose"
  | "amber"
  | "mono"
  | "neon";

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
  {
    id: "lavender",
    name: "Lavender",
    description: "Soft violet with pastel glow",
    swatch: "linear-gradient(135deg, hsl(270 80% 65%), hsl(310 80% 70%))",
  },
  {
    id: "ocean",
    name: "Ocean",
    description: "Teal currents on deep navy",
    swatch: "linear-gradient(135deg, hsl(180 85% 50%), hsl(210 90% 55%))",
  },
  {
    id: "rose",
    name: "Rose Gold",
    description: "Blush pink with golden warmth",
    swatch: "linear-gradient(135deg, hsl(345 80% 65%), hsl(30 90% 65%))",
  },
  {
    id: "amber",
    name: "Amber Dusk",
    description: "Honey amber on warm charcoal",
    swatch: "linear-gradient(135deg, hsl(38 95% 55%), hsl(15 90% 55%))",
  },
  {
    id: "mono",
    name: "Mono",
    description: "Pure greyscale minimal",
    swatch: "linear-gradient(135deg, hsl(0 0% 30%), hsl(0 0% 70%))",
  },
  {
    id: "neon",
    name: "Neon",
    description: "Electric green on jet black",
    swatch: "linear-gradient(135deg, hsl(140 100% 55%), hsl(180 100% 55%))",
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