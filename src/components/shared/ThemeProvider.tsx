"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

interface ThemeContextValue {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  bindUserId: (userId: string | null | undefined) => void;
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
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [themeMode, setThemeModeState] = useState<ThemeMode>("system");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");

  // Initial read from storage
  useEffect(() => {
    const initial = readStoredMode(userId);
    setThemeModeState(initial);
    setResolvedTheme(applyThemeToDocument(initial));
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

  return (
    <ThemeContext.Provider
      value={{
        themeMode,
        resolvedTheme,
        setThemeMode,
        toggleTheme,
        bindUserId,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
