"use client";

import { useState, useEffect, Suspense } from "react";
import { usePathname } from "next/navigation";
import { MotionConfig, motion } from "motion/react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Navbar } from "@/components/layout/Navbar";
import { BottomNavbar } from "@/components/layout/BottomNavbar";
import { PageContainer } from "@/components/ui/PageLayout";
import { useTheme } from "@/components/shared/ThemeProvider";
import { useOffline } from "@/components/offline/OfflineProvider";
import { WifiOff } from "lucide-react";
import { SessionPayload } from "@/lib/auth/session";

interface DashboardShellProps {
  user: SessionPayload;
  storeName: string;
  children: React.ReactNode;
}

export function DashboardShell({ user, storeName, children }: DashboardShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const { bindUserId } = useTheme();
  const { isOnline, pendingCount } = useOffline();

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
    const timer = window.setTimeout(
      handleSessionExpired,
      Math.min(msRemaining, 2147483647)
    );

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

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-[100dvh] w-full bg-white dark:bg-[#151C27] flex flex-col transition-colors overflow-x-hidden pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        {/* Full Page Shell Container */}
        <div className="w-full h-[100dvh] flex overflow-hidden">
          {/* Sidebar Component */}
          <Sidebar
            user={user}
            storeName={storeName}
            isOpen={mobileMenuOpen}
            onClose={() => setMobileMenuOpen(false)}
          />

          {/* Main Content Area */}
          <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-white dark:bg-[#151C27]">
            <Navbar
              storeName={storeName}
              onMenuToggle={() => setMobileMenuOpen((prev) => !prev)}
            />
            {!isOnline && (
              <div
                role="status"
                className="shrink-0 px-4 py-2 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200/80 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 text-xs flex items-center justify-center gap-2"
              >
                <WifiOff className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Sedang offline — data disimpan di perangkat
                  {pendingCount > 0 ? ` (${pendingCount} menunggu sinkronisasi)` : ""}.
                </span>
              </div>
            )}
            <main
              className={`flex-1 min-h-0 flex flex-col overflow-x-hidden relative ${
                pathname === "/kasir"
                  ? "overflow-y-auto px-4 sm:px-6 pt-4 pb-6"
                  : pathname === "/owner/produk" || pathname === "/member"
                  ? "overflow-hidden pb-16 lg:pb-0"
                  : "overflow-y-auto pb-24 lg:pb-6"
              }`}
            >
              <motion.div
                key={pathname}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="flex-1 min-h-0 flex flex-col"
              >
                {pathname === "/kasir" ? (
                  children
                ) : pathname === "/owner/produk" || pathname === "/member" ? (
                  <PageContainer className="flex-1 min-h-0 flex flex-col !py-4 !space-y-0">
                    {children}
                  </PageContainer>
                ) : (
                  <PageContainer>{children}</PageContainer>
                )}
              </motion.div>
            </main>
            <Suspense fallback={null}>
              <BottomNavbar
                user={user}
                onMenuToggle={() => setMobileMenuOpen((prev) => !prev)}
              />
            </Suspense>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
