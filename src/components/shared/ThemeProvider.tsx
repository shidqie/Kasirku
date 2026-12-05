"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";
export type AccentPreset = "slate" | "blue" | "emerald" | "purple" | "orange" | "red";

export const ACCENT_PRESETS: Record<
  AccentPreset,
  { label: string; p: string; h: string; a: string; l: string; b: string }
> = {
  slate: { label: "Hitam", p: "#0F172A", h: "#334155", a: "#020617", l: "#F1F5F9", b: "#CBD5E1" },
  blue: { label: "Biru", p: "#2563EB", h: "#1D4ED8", a: "#1E40AF", l: "#DBEAFE", b: "#93C5FD" },
  emerald: { label: "Hijau", p: "#059669", h: "#047857", a: "#065F46", l: "#D1FAE5", b: "#6EE7B7" },
  purple: { label: "Ungu", p: "#7C3AED", h: "#6D28D9", a: "#5B21B6", l: "#EDE9FE", b: "#C4B5FD" },
  orange: { label: "Oranye", p: "#EA580C", h: "#C2410C", a: "#9A3412", l: "#FFEDD5", b: "#FDBA74" },
  red: { label: "Merah", p: "#DC2626", h: "#B91C1C", a: "#991B1B", l: "#FEE2E2", b: "#FCA5A5" },
};

interface ThemeContextValue {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  bindUserId: (userId: string | null | undefined) => void;
  accentColor: AccentPreset;
  setAccentColor: (accent: AccentPreset) => void;
}

const ACTIVE_STORAGE_KEY = "kasirku_theme_active";
const LEGACY_STORAGE_KEY = "app_theme";

function getUserStorageKey(userId: string) {
  return `kasirku_theme_user_${userId}`;
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function resolveTheme(mode: ThemeMode): ResolvedTheme {
  return mode === "system" ? getSystemTheme() : mode;
}

function applyThemeToDocument(mode: ThemeMode): ResolvedTheme {
  const resolved = resolveTheme(mode);
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.classList.toggle("dark", resolved === "dark");
    root.setAttribute("data-theme", resolved);
    root.setAttribute("data-theme-mode", mode);
    root.style.colorScheme = resolved;
  }
  return resolved;
}

function readStoredMode(userId?: string | null): ThemeMode {
  if (typeof window === "undefined") return "system";
  try {
    if (userId) {
      const userSaved = localStorage.getItem(getUserStorageKey(userId));
      if (userSaved === "light" || userSaved === "dark" || userSaved === "system") {
        return userSaved;
      }
    }
    const activeSaved = localStorage.getItem(ACTIVE_STORAGE_KEY);
    if (activeSaved === "light" || activeSaved === "dark" || activeSaved === "system") {
      return activeSaved;
    }
    const legacySaved = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacySaved === "light" || legacySaved === "dark") {
      return legacySaved;
    }
  } catch {
    // ignore storage errors
  }
  return "system";
}

const ThemeContext = createContext<ThemeContextValue>({
  themeMode: "system",
  resolvedTheme: "light",
  setThemeMode: () => {},
  toggleTheme: () => {},
  bindUserId: () => {},
  accentColor: "slate",
  setAccentColor: () => {},
});

const ACCENT_STORAGE_KEY = "kasirku_accent_color";

function applyAccentToDocument(accent: AccentPreset) {
  const c = ACCENT_PRESETS[accent] || ACCENT_PRESETS.slate;
  if (typeof document !== "undefined") {
    const r = document.documentElement;
    r.style.setProperty("--primary", c.p);
    r.style.setProperty("--primary-hover", c.h);
    r.style.setProperty("--primary-active", c.a);
    r.style.setProperty("--primary-light", c.l);
    r.style.setProperty("--primary-border", c.b);
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [themeMode, setThemeModeState] = useState<ThemeMode>("system");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");
  const [accentColor, setAccentColorState] = useState<AccentPreset>("slate");

  // Initial read from storage
  useEffect(() => {
    const initial = readStoredMode(userId);
    setThemeModeState(initial);
    setResolvedTheme(applyThemeToDocument(initial));
    try {
      const savedAccent = localStorage.getItem(ACCENT_STORAGE_KEY) as AccentPreset | null;
      if (savedAccent && ACCENT_PRESETS[savedAccent]) {
        setAccentColorState(savedAccent);
        applyAccentToDocument(savedAccent);
      }
    } catch {
      // ignore storage errors
    }
  }, [userId]);

  // Listen to OS/device theme changes when mode is "system"
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const handleChange = () => {
      if (themeMode === "system") {
        setResolvedTheme(applyThemeToDocument("system"));
      }
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, [themeMode]);

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      setThemeModeState(mode);
      setResolvedTheme(applyThemeToDocument(mode));
      try {
        localStorage.setItem(ACTIVE_STORAGE_KEY, mode);
        if (userId) {
          localStorage.setItem(getUserStorageKey(userId), mode);
        }
        if (mode === "light" || mode === "dark") {
          localStorage.setItem(LEGACY_STORAGE_KEY, mode);
        } else {
          localStorage.removeItem(LEGACY_STORAGE_KEY);
        }
      } catch {
        // ignore storage errors
      }
    },
    [userId]
  );

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = resolvedTheme === "dark" ? "light" : "dark";
    setThemeMode(next);
  }, [resolvedTheme, setThemeMode]);

  const bindUserId = useCallback((nextUserId: string | null | undefined) => {
    const normalized = nextUserId || null;
    setUserId((prev) => (prev === normalized ? prev : normalized));
  }, []);

  const setAccentColor = useCallback((accent: AccentPreset) => {
    setAccentColorState(accent);
    applyAccentToDocument(accent);
    try {
      localStorage.setItem(ACCENT_STORAGE_KEY, accent);
    } catch {
      // ignore storage errors
    }
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        themeMode,
        resolvedTheme,
        setThemeMode,
        toggleTheme,
        bindUserId,
        accentColor,
        setAccentColor,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
