"use client";

import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  headerExtra?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  isDirty?: boolean;
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  headerExtra,
  children,
  footer,
  isDirty = false,
}: DrawerProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const touchStartY = useRef<number | null>(null);
  const [dragOffset, setDragOffset] = useState(0);

  const attemptClose = React.useCallback(() => {
    if (isDirty) {
      const ok = window.confirm("Buang perubahan yang belum disimpan?");
      if (!ok) return;
    }
    onClose();
  }, [isDirty, onClose]);

  // Lock body scroll & handle Escape + Focus trap
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        attemptClose();
        return;
      }
      if (e.key === "Tab" && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, attemptClose]);

  // Browser Back button closes drawer on mobile
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    window.history.pushState({ drawerOpen: true }, "");
    const onPopState = () => {
      onClose();
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/50"
      onClick={attemptClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          touchStartY.current = e.touches[0]?.clientY ?? null;
        }}
        onTouchMove={(e) => {
          if (touchStartY.current === null) return;
          const delta = (e.touches[0]?.clientY ?? 0) - touchStartY.current;
          if (delta > 0 && window.innerWidth < 640) {
            setDragOffset(delta);
          }
        }}
        onTouchEnd={() => {
          if (dragOffset > 90) {
            setDragOffset(0);
            attemptClose();
          } else {
            setDragOffset(0);
          }
          touchStartY.current = null;
        }}
        style={dragOffset > 0 ? { transform: `translateY(${dragOffset}px)` } : undefined}
        className="w-full sm:w-[480px] max-h-[90vh] sm:max-h-screen sm:h-full bg-white dark:bg-[#141417] border-t sm:border-t-0 sm:border-l border-slate-200 dark:border-zinc-800 rounded-t-2xl sm:rounded-none shadow-2xl flex flex-col transition-transform duration-150"
      >
        {/* Mobile drag handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-zinc-700" />
        </div>

        {/* Fixed Header */}
        <div className="shrink-0 flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-zinc-800">
          <div className="min-w-0 flex-1">
            {title && (
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100 truncate">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {headerExtra}
            <button
              type="button"
              onClick={attemptClose}
              aria-label="Tutup drawer"
              className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">{children}</div>

        {/* Fixed Footer */}
        {footer && (
          <div className="shrink-0 px-5 py-3.5 border-t border-slate-100 dark:border-zinc-800 bg-white dark:bg-[#141417] flex items-center justify-end gap-2 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
