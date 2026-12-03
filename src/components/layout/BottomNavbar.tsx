"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  History,
  Users,
  Package,
  ShoppingCart,
  QrCode,
  LayoutGrid,
  X,
  ChevronRight,
  LayoutDashboard,
  BarChart3,
  Settings,
  LogOut,
  type LucideIcon,
} from "lucide-react";
import { SessionPayload } from "@/lib/auth/session";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

interface BottomNavbarProps {
  user: SessionPayload;
  /** Opsional: dipanggil saat tombol Keluar ditekan */
  onLogout?: () => void;
}

const SWIPE_CLOSE_THRESHOLD = 70; // px

export function BottomNavbar({ user, onLogout }: BottomNavbarProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const closeDrawer = useCallback(() => setOpen(false), []);

  // Tutup drawer otomatis saat pindah halaman
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Kunci scroll body + tutup dengan tombol Esc
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Halaman kasir memakai bottom bar checkout sendiri agar tidak bertumpuk
  if (pathname === "/kasir") {
    return null;
  }

  const isStaffOnly = user.role === "STAFF_KASIR" || user.role === "STAFF";

  const leftItems: NavItem[] = [
    { label: "Kasir", href: "/kasir", icon: ShoppingCart },
    { label: "Riwayat", href: "/transaksi", icon: History },
  ];

  const rightItem: NavItem = isStaffOnly
    ? { label: "Piutang", href: "/member", icon: Users }
    : { label: "Produk", href: "/owner/produk", icon: Package };

  // Menu di dalam drawer. Sesuaikan href dengan route aplikasi kamu.
  const drawerItems: NavItem[] = isStaffOnly
    ? [
        { label: "Kasir", href: "/kasir", icon: ShoppingCart },
        { label: "Riwayat Transaksi", href: "/transaksi", icon: History },
        { label: "Piutang Member", href: "/member", icon: Users },
      ]
    : [
        { label: "Dashboard", href: "/owner", icon: LayoutDashboard },
        { label: "Kasir", href: "/kasir", icon: ShoppingCart },
        { label: "Riwayat Transaksi", href: "/transaksi", icon: History },
        { label: "Produk", href: "/owner/produk", icon: Package },
        { label: "Piutang Member", href: "/member", icon: Users },
        { label: "Laporan", href: "/owner/laporan", icon: BarChart3 },
        { label: "Pengaturan", href: "/owner/pengaturan", icon: Settings },
      ];

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  // Swipe ke kanan untuk menutup drawer
  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (delta > SWIPE_CLOSE_THRESHOLD) closeDrawer();
  };

  return (
    <>
      {/* ===== Bottom bar ===== */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#121214]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-zinc-800 pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid grid-cols-5 h-16 px-2">
          {leftItems.map((item) => (
            <li key={item.href} className="min-w-0">
              <BarLink item={item} active={isActive(item.href)} />
            </li>
          ))}

          {/* Tengah: QRIS Dinamis (menonjol) */}
          <li className="min-w-0 flex justify-center">
            <Link
              href="/kasir?qris=1"
              aria-label="QRIS Dinamis"
              className="relative flex flex-col items-center justify-end h-full w-full pb-2"
            >
              <span
                className="absolute -top-5 w-14 h-14 rounded-full flex items-center justify-center text-white shadow-lg ring-4 ring-white dark:ring-[#121214] transition-transform duration-150 active:scale-90"
                style={{ backgroundColor: "var(--primary, #DC2626)" }}
              >
                <QrCode className="w-6 h-6" strokeWidth={2} />
              </span>
              <span className="text-[11px] font-semibold leading-none text-slate-900 dark:text-zinc-100">
                QRIS
              </span>
            </Link>
          </li>

          <li className="min-w-0">
            <BarLink item={rightItem} active={isActive(rightItem.href)} />
          </li>

          <li className="min-w-0">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Menu lainnya"
              aria-haspopup="dialog"
              aria-expanded={open}
              className="relative flex flex-col items-center justify-center gap-1 h-full w-full text-slate-500 dark:text-zinc-400 active:text-slate-900 dark:active:text-zinc-200 transition-colors cursor-pointer"
            >
              <LayoutGrid className="w-5 h-5 shrink-0" strokeWidth={1.75} />
              <span className="text-[11px] font-medium leading-none">Lainnya</span>
            </button>
          </li>
        </ul>
      </nav>

      {/* ===== Drawer dari kanan ===== */}
      <div
        className={`lg:hidden fixed inset-0 z-50 ${open ? "" : "pointer-events-none"}`}
        aria-hidden={!open}
      >
        {/* Overlay */}
        <div
          onClick={closeDrawer}
          className={`absolute inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity duration-300 ease-out motion-reduce:transition-none ${
            open ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* Panel */}
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Menu lainnya"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          className={`absolute right-0 top-0 h-full w-[84%] max-w-[340px] flex flex-col bg-white dark:bg-[#121214] shadow-2xl border-l border-slate-200/80 dark:border-zinc-800 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] will-change-transform motion-reduce:transition-none ${
            open ? "translate-x-0" : "translate-x-full"
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-4 border-b border-slate-200/80 dark:border-zinc-800">
            <div className="min-w-0">
              <p className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Menu
              </p>
              <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                {String(user.role).replace(/_/g, " ").toLowerCase()}
              </p>
            </div>
            <button
              type="button"
              onClick={closeDrawer}
              aria-label="Tutup menu"
              className="w-9 h-9 -mr-1 rounded-full flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 active:scale-95 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Daftar menu */}
          <nav className="flex-1 overflow-y-auto overscroll-contain px-3 py-3">
            <ul className="space-y-1">
              {drawerItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={closeDrawer}
                      className={`flex items-center gap-3 rounded-xl px-3 py-3 transition-colors ${
                        active
                          ? "bg-[var(--primary,#DC2626)]/10 text-[var(--primary,#DC2626)]"
                          : "text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800/70"
                      }`}
                    >
                      <Icon className="w-5 h-5 shrink-0" strokeWidth={active ? 2.2 : 1.75} />
                      <span className="flex-1 text-sm font-medium truncate">
                        {item.label}
                      </span>
                      <ChevronRight className="w-4 h-4 shrink-0 opacity-40" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Footer */}
          {onLogout && (
            <div className="px-3 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-slate-200/80 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  closeDrawer();
                  onLogout();
                }}
                className="w-full flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
              >
                <LogOut className="w-5 h-5 shrink-0" strokeWidth={1.75} />
                Keluar
              </button>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

/** Item biasa di bottom bar (ikon + label + indikator aktif di atas) */
function BarLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`relative flex flex-col items-center justify-center gap-1 h-full w-full transition-colors ${
        active
          ? "text-[var(--primary,#DC2626)]"
          : "text-slate-500 dark:text-zinc-400 active:text-slate-900 dark:active:text-zinc-200"
      }`}
    >
      <span
        className={`absolute top-0 h-0.5 rounded-full bg-[var(--primary,#DC2626)] transition-all duration-200 ${
          active ? "w-8 opacity-100" : "w-0 opacity-0"
        }`}
      />
      <Icon className="w-5 h-5 shrink-0" strokeWidth={active ? 2.2 : 1.75} />
      <span className="text-[11px] font-medium leading-none truncate max-w-full">
        {item.label}
      </span>
    </Link>
  );
}