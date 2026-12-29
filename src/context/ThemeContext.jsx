import { createContext, useCallback, useContext, useEffect, useState } from "react";

const STORAGE_KEY = "apicos_theme";
const ACCENT_KEY = "apicos_accent";
const GLOW_KEY = "apicos_glow";

export const ACCENT_PALETTES = [
  { id: "violet", label: "Violet", swatch: "linear-gradient(135deg, #8b5cf6, #6366f1)" },
  { id: "rose", label: "Rose", swatch: "linear-gradient(135deg, #f43f5e, #ec4899)" },
  { id: "cyan", label: "Cyan", swatch: "linear-gradient(135deg, #06b6d4, #0ea5e9)" },
  { id: "emerald", label: "Emerald", swatch: "linear-gradient(135deg, #10b981, #14b8a6)" },
  { id: "amber", label: "Amber", swatch: "linear-gradient(135deg, #f59e0b, #f97316)" },
  { id: "mono", label: "Monokrom", swatch: "linear-gradient(135deg, #71717a, #3f3f46)" },
];

export const GLOW_LEVELS = [
  { id: "off", label: "Mati" },
  { id: "subtle", label: "Lembut" },
  { id: "vivid", label: "Kuat" },
];

const VALID_ACCENTS = new Set(ACCENT_PALETTES.map((p) => p.id));
const VALID_GLOWS = new Set(GLOW_LEVELS.map((g) => g.id));

const META_COLORS = { dark: "#0a0a0f", light: "#f6f6fa" };

const ThemeContext = createContext({
  theme: "dark",
  accent: "violet",
  glow: "subtle",
  toggleTheme: () => {},
  setTheme: () => {},
  setAccent: () => {},
  setGlow: () => {},
  resetAppearance: () => {},
});

function readInitialTheme() {
  if (typeof window === "undefined") return "dark";
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    /* ignore */
  }
  return document.documentElement.classList.contains("light") ? "light" : "dark";
}

function readInitialAccent() {
  if (typeof window === "undefined") return "violet";
  try {
    const saved = localStorage.getItem(ACCENT_KEY);
    if (saved && VALID_ACCENTS.has(saved)) return saved;
  } catch {
    /* ignore */
  }
  return "violet";
}

function readInitialGlow() {
  if (typeof window === "undefined") return "subtle";
  try {
    const saved = localStorage.getItem(GLOW_KEY);
    if (saved && VALID_GLOWS.has(saved)) return saved;
  } catch {
    /* ignore */
  }
  return "subtle";
}

function applyTheme(theme, animate) {
  const root = document.documentElement;
  if (animate) {
    root.classList.add("theme-transition");
    window.setTimeout(() => root.classList.remove("theme-transition"), 400);
  }
  root.classList.toggle("light", theme === "light");
  root.classList.toggle("dark", theme !== "light");
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", META_COLORS[theme] || META_COLORS.dark);
}

function applyAccent(accent) {
  document.documentElement.setAttribute("data-accent", VALID_ACCENTS.has(accent) ? accent : "violet");
}

function applyGlow(glow) {
  document.documentElement.setAttribute("data-glow", VALID_GLOWS.has(glow) ? glow : "subtle");
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(readInitialTheme);
  const [accent, setAccentState] = useState(readInitialAccent);
  const [glow, setGlowState] = useState(readInitialGlow);

  useEffect(() => {
    applyTheme(theme, false);
    applyAccent(accent);
    applyGlow(glow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setTheme = useCallback((next) => {
    setThemeState(next);
    applyTheme(next, true);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  const setAccent = useCallback((next) => {
    const valid = VALID_ACCENTS.has(next) ? next : "violet";
    setAccentState(valid);
    applyAccent(valid);
    try {
      localStorage.setItem(ACCENT_KEY, valid);
    } catch {
      /* ignore */
    }
  }, []);

  const setGlow = useCallback((next) => {
    const valid = VALID_GLOWS.has(next) ? next : "subtle";
    setGlowState(valid);
    applyGlow(valid);
    try {
      localStorage.setItem(GLOW_KEY, valid);
    } catch {
      /* ignore */
    }
  }, []);

  const resetAppearance = useCallback(() => {
    setTheme("dark");
    setAccent("violet");
    setGlow("subtle");
  }, [setTheme, setAccent, setGlow]);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "light" ? "dark" : "light");
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        accent,
        glow,
        toggleTheme,
        setTheme,
        setAccent,
        setGlow,
        resetAppearance,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => useContext(ThemeContext);
