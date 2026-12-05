"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useSound, type SoundType } from "@/components/shared/SoundProvider";

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
}

interface ToastContextValue {
  showToast: (type: ToastType, message: string, soundType?: SoundType, id?: string) => void;
  success: (message: string, soundType?: SoundType, id?: string) => void;
  error: (message: string, soundType?: SoundType, id?: string) => void;
  info: (message: string, soundType?: SoundType, id?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const { play } = useSound();

  const removeToast = useCallback((id: string) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (type: ToastType, message: string, soundType?: SoundType, customId?: string) => {
      if (!message) return;
      play(soundType ?? type);
      const id = customId || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      setToasts((prev) => {
        const exists = prev.some((t) => t.id === id);
        if (exists) {
          return prev.map((t) => (t.id === id ? { ...t, type, message } : t));
        }
        return [...prev, { id, type, message }];
      });

      const existingTimer = timersRef.current.get(id);
      if (existingTimer) clearTimeout(existingTimer);
      const timer = setTimeout(() => {
        removeToast(id);
      }, 2500);
      timersRef.current.set(id, timer);
    },
    [play, removeToast]
  );

  const success = useCallback(
    (msg: string, soundType?: SoundType, id?: string) => showToast("success", msg, soundType, id),
    [showToast]
  );
  const error = useCallback(
    (msg: string, soundType?: SoundType, id?: string) => showToast("error", msg, soundType, id),
    [showToast]
  );
  const info = useCallback(
    (msg: string, soundType?: SoundType, id?: string) => showToast("info", msg, soundType, id),
    [showToast]
  );

  const contextValue = useMemo(
    () => ({ showToast, success, error, info }),
    [showToast, success, error, info]
  );

  return (
    <ToastContext.Provider value={contextValue}>
      {children}

      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] z-[9999] mx-auto flex w-fit max-w-full flex-col items-center gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className="toast-in pointer-events-auto max-w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm text-white shadow-lg"
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: () => {},
      success: () => {},
      error: () => {},
      info: () => {},
    };
  }
  return ctx;
}

export function PopupAlert({
  type,
  message,
  soundType,
  onClear,
}: {
  type: ToastType;
  message: string | null | undefined;
  soundType?: SoundType;
  onClear?: () => void;
}) {
  const { showToast } = useToast();

  useEffect(() => {
    if (message) {
      showToast(type, message, soundType);
      onClear?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message]);

  return null;
}
