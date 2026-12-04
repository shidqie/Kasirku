"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

interface BottomNavbarProps {
  user: SessionPayload;
  /** Dipanggil saat tombol Lainnya ditekan untuk membuka Sidebar utama */
  onMenuToggle?: () => void;
}

export function BottomNavbar({ user, onMenuToggle }: BottomNavbarProps) {
  const pathname = usePathname();

  const isOwnerOrKepala =
    user.role === "OWNER" || user.role === "KEPALA_TOKO" || user.role === "SUPER_ADMIN";

  const leftItems: NavItem[] = [
    { label: "Kasir", href: "/kasir", icon: ShoppingCart },
    { label: "Riwayat", href: "/transaksi", icon: History },
  ];

  const rightItem: NavItem = isOwnerOrKepala
    ? { label: "Produk", href: "/owner/produk", icon: Package }
    : { label: "Piutang", href: "/member", icon: Users };

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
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
            onClick={() => onMenuToggle?.()}
            aria-label="Menu lainnya"
            className="relative flex flex-col items-center justify-center gap-1 h-full w-full text-slate-500 dark:text-zinc-400 active:text-slate-900 dark:active:text-zinc-200 transition-colors cursor-pointer"
          >
            <LayoutGrid className="w-5 h-5 shrink-0" strokeWidth={1.75} />
            <span className="text-[11px] font-medium leading-none">Lainnya</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}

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
