"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  History,
  Users,
  Package,
  ShoppingCart,
  QrCode,
  LayoutGrid,
  type LucideIcon,
} from "lucide-react";
import { SessionPayload } from "@/lib/auth/session";

interface BottomNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

interface BottomNavbarProps {
  user: SessionPayload;
  onMenuToggle: () => void;
}

export function BottomNavbar({ user, onMenuToggle }: BottomNavbarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Halaman kasir memakai bottom bar checkout sendiri agar tidak bertumpuk
  if (pathname === "/kasir") {
    return null;
  }

  const isStaffOnly = user.role === "STAFF_KASIR" || user.role === "STAFF";

  const leftItems: BottomNavItem[] = [
    { label: "Kasir", href: "/kasir", icon: ShoppingCart },
    { label: "Riwayat", href: "/transaksi", icon: History },
  ];

  const rightItem: BottomNavItem = isStaffOnly
    ? { label: "Piutang", href: "/member", icon: Users }
    : { label: "Produk", href: "/owner/produk", icon: Package };

  const isActive = (href: string) => {
    if (href.includes("?")) {
      const [base, query] = href.split("?");
      const tab = new URLSearchParams(query).get("tab");
      return pathname === base && (searchParams.get("tab") || "tenants") === tab;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav
      aria-label="Navigasi bawah mobile"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#121214]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-zinc-800 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 items-end h-16 px-1">
        {/* 2 Item Kiri */}
        {leftItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 h-16 min-w-0 px-1 transition-colors ${
                active
                  ? "text-[var(--primary,#DC2626)]"
                  : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" strokeWidth={active ? 2.2 : 1.75} />
              <span className="text-[11px] font-medium leading-none truncate">{item.label}</span>
            </Link>
          );
        })}

        {/* Item Tengah: QRIS Dinamis (Menonjol) */}
        <Link
          href="/kasir?qris=1"
          aria-label="QRIS Dinamis"
          className="flex flex-col items-center justify-end pb-2 h-16 min-w-0 group"
        >
          <span
            className="w-12 h-12 -mt-5 rounded-2xl flex items-center justify-center text-white shadow-md transition-transform active:scale-95"
            style={{ backgroundColor: "var(--primary, #DC2626)" }}
          >
            <QrCode className="w-6 h-6" strokeWidth={2} />
          </span>
          <span className="text-[11px] font-semibold leading-none mt-1 text-slate-900 dark:text-zinc-100">
            QRIS
          </span>
        </Link>

        {/* Item ke-4: Produk / Piutang */}
        {(() => {
          const Icon = rightItem.icon;
          const active = isActive(rightItem.href);
          return (
            <Link
              href={rightItem.href}
              className={`flex flex-col items-center justify-center gap-1 h-16 min-w-0 px-1 transition-colors ${
                active
                  ? "text-[var(--primary,#DC2626)]"
                  : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" strokeWidth={active ? 2.2 : 1.75} />
              <span className="text-[11px] font-medium leading-none truncate">
                {rightItem.label}
              </span>
            </Link>
          );
        })()}

        {/* Item ke-5: Lainnya */}
        <button
          type="button"
          onClick={onMenuToggle}
          aria-label="Menu lainnya"
          className="flex flex-col items-center justify-center gap-1 h-16 min-w-0 px-1 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 transition-colors cursor-pointer"
        >
          <LayoutGrid className="w-5 h-5 shrink-0" strokeWidth={1.75} />
          <span className="text-[11px] font-medium leading-none truncate">Lainnya</span>
        </button>
      </div>
    </nav>
  );
}
