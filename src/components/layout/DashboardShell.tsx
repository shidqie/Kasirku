"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { MotionConfig } from "motion/react";
import { PageContainer } from "@/components/ui/PageLayout";
import { useTheme } from "@/components/shared/ThemeProvider";
import { AppHeader } from "@/components/shell/AppHeader";
import { BottomNav } from "@/components/shell/BottomNav";
import { FULL_BLEED_PATHS } from "@/components/shell/nav";
import { SessionPayload } from "@/lib/auth/session";

interface DashboardShellProps {
  user: SessionPayload;
  storeName: string;
  children: React.ReactNode;
}

export function DashboardShell({ user, storeName, children }: DashboardShellProps) {
  const pathname = usePathname();
  const { bindUserId } = useTheme();

  useEffect(() => {
    bindUserId(user.userId);
  }, [user.userId, bindUserId]);

  useEffect(() => {
    if (!user.exp) return;

    const handleSessionExpired = () => {
      fetch("/api/auth/logout", { method: "POST" }).finally(() => {
        window.location.replace("/login");
      });
    };

    const checkExpiry = () => {
      if (user.exp && user.exp * 1000 <= Date.now()) {
        handleSessionExpired();
        return true;
      }
      return false;
    };

    if (checkExpiry()) return;

    const msRemaining = user.exp * 1000 - Date.now();
    const timer = window.setTimeout(handleSessionExpired, Math.min(msRemaining, 2147483647));

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        checkExpiry();
      }
    };

    window.addEventListener("focus", onVisibilityOrFocus);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", onVisibilityOrFocus);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
    };
  }, [user.exp]);

  const fullBleed = FULL_BLEED_PATHS.has(pathname);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-[100dvh] min-h-0 w-full flex-col overflow-hidden bg-white text-slate-900">
        <AppHeader storeName={storeName} />

        <main
          key={pathname}
          className={
            fullBleed
              ? "page-in flex min-h-0 flex-1 flex-col overflow-hidden [&>section]:min-h-0 [&>section]:flex-1"
              : "page-in min-h-0 flex-1 overflow-y-auto"
          }
        >
          {fullBleed ? (
            children
          ) : (
            <PageContainer>{children}</PageContainer>
          )}
        </main>

        <BottomNav />
      </div>
    </MotionConfig>
  );
}
