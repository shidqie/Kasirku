"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  ChevronDown,
  ClipboardList,
  History,
  LayoutDashboard,
  Layers,
  LogOut,
  Package,
  PackagePlus,
  QrCode,
  ShoppingCart,
  Tag,
  TrendingUp,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useSound } from "@/components/shared/SoundProvider";
import { useToast } from "@/components/shared/ToastProvider";

interface MenuItem {
  label: string;
  icon: LucideIcon;
  href?: string;
  sound?: boolean;
  perms?: string[][];
}

interface Group {
  id: string;
  title: string;
  closed?: boolean;
  items: MenuItem[];
}

const GROUPS: Group[] = [
  {
    id: "utama",
    title: "Utama",
    items: [{ label: "Dashboard", icon: LayoutDashboard, href: "/kasir/dashboard" }],
  },
  {
    id: "jual",
    title: "Transaksi",
    items: [
      { label: "Kasir", icon: ShoppingCart, href: "/kasir", perms: [["kasir:access"]] },
      { label: "Quick QRIS", icon: QrCode, href: "/kasir?qris=1", perms: [["kasir:access"]] },
      {
        label: "Riwayat Transaksi",
        icon: History,
        href: "/transaksi",
        perms: [["transaksi:view"]],
      },
    ],
  },
  {
    id: "pelanggan",
    title: "Manajemen Konsumen",
    items: [
      {
        label: "Daftar Pelanggan",
        icon: Users,
        href: "/pelanggan",
        perms: [["pelanggan:view"]],
      },
      {
        label: "Pelanggan Teratas",
        icon: TrendingUp,
        href: "/pelanggan/teratas",
        perms: [["pelanggan:view"], ["reports:sales"]],
      },
      {
        label: "Piutang",
        icon: Wallet,
        href: "/member",
        perms: [["piutang:view"], ["pelanggan:view"]],
      },
    ],
  },
  {
    id: "master",
    title: "Manajemen Produk",
    items: [
      {
        label: "Produk & Harga",
        icon: Package,
        href: "/owner/produk",
        perms: [["produk:view", "produk:manage"]],
      },
      {
        label: "Perubahan Harga",
        icon: Tag,
        href: "/harga",
        perms: [["produk:view", "produk:manage"]],
      },
      {
        label: "Satuan & Konversi",
        icon: ArrowLeftRight,
        href: "/owner/satuan",
        perms: [["satuan:manage"]],
      },
      {
        label: "Kategori Produk",
        icon: Layers,
        href: "/owner/kategori",
        perms: [["kategori:manage"]],
      },
      {
        label: "Aturan Promo",
        icon: Tag,
        href: "/owner/promo",
        perms: [["produk:view", "produk:manage", "kasir:access"]],
      },
    ],
  },
  {
    id: "stok",
    title: "Manajemen Stok",
    closed: true,
    items: [
      {
        label: "Manajemen Stok",
        icon: Package,
        href: "/stok/perlu-belanja",
        perms: [["stok:view"]],
      },
      {
        label: "Stok Opname",
        icon: ClipboardList,
        href: "/stok/opname",
        perms: [["stok:opname_submit", "stok:opname_approve"]],
      },
      {
        label: "Barang Masuk",
        icon: PackagePlus,
        href: "/stok/barang-masuk",
        perms: [["stok:barang_masuk"]],
      },
    ],
  },
  {
    id: "sistem",
    title: "Sistem",
    items: [{ label: "Pengaturan Suara", icon: Volume2, href: "/pengaturan", sound: true }],
  },
];

function allowed(item: MenuItem, role: string, perms: string[]) {
  if (role === "OWNER" || role === "SUPER_ADMIN") return true;
  if (!item.perms) return true;
  return item.perms.some((group) => group.every((p) => perms.includes(p)));
}

export default function LainnyaPage() {
  const router = useRouter();
  const toast = useToast();
  const { enabled, toggle, play } = useSound();
  const [user, setUser] = useState<{ nama: string; username: string; role: string; permissions: string[] } | null>(null);
  const [closed, setClosed] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(GROUPS.map((g) => [g.id, !!g.closed]))
  );
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.user) {
          setUser({
            nama: d.user.nama || "Pengguna",
            username: d.user.username || "",
            role: d.user.role || "STAFF_KASIR",
            permissions: Array.isArray(d.user.permissions) ? d.user.permissions : [],
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const visibleGroups = useMemo(() => {
    if (!user) return GROUPS;
    return GROUPS.map((g) => ({
      ...g,
      items: g.items.filter((item) => allowed(item, user.role, user.permissions)),
    })).filter((g) => g.items.length > 0);
  }, [user]);

  const toggleSound = useCallback(() => {
    toggle();
    play("click");
  }, [toggle, play]);

  const handleLogout = useCallback(async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      /* tetap arahkan ke login */
    } finally {
      window.location.replace("/login");
    }
  }, [loggingOut]);

  const openItem = (item: MenuItem) => {
    if (item.sound) return toggleSound();
    if (!item.href) return toast.info(`${item.label} belum tersedia`);
    router.push(item.href);
  };

  const initial = (user?.nama || "P").trim().charAt(0).toUpperCase() || "P";

  return (
    <section className="mx-auto flex h-full min-h-0 w-full max-w-xl flex-col overflow-hidden bg-white text-slate-900">
      <div
        data-scroll
        className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="flex items-center gap-4 px-1">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 text-sm font-bold tracking-tight">
            TG
          </div>
          <h1 className="min-w-0 flex-1 truncate text-lg font-semibold tracking-tight">
            {user ? user.nama : "Toko Gagan"}
          </h1>
        </div>

        {visibleGroups.map((group) => {
          const collapsed = closed[group.id];
          return (
            <div key={group.id} className="mt-4">
              <button
                type="button"
                aria-expanded={!collapsed}
                onClick={() =>
                  setClosed((prev) => ({ ...prev, [group.id]: !prev[group.id] }))
                }
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold uppercase tracking-widest text-slate-400 outline-none hover:text-slate-600 focus-visible:bg-slate-50"
              >
                {group.title}
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-300 ease-out ${
                    collapsed ? "-rotate-90" : ""
                  }`}
                />
              </button>
              <div
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(.4,0,.2,1)] ${
                  collapsed ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"
                }`}
                aria-hidden={collapsed}
              >
                <div className="overflow-hidden">
                  <ul className="mt-1">
                    {group.items.map((item) => {
                      const Icon = item.sound ? (enabled ? Volume2 : VolumeX) : item.icon;
                      return (
                        <li key={item.label}>
                          <button
                            type="button"
                            tabIndex={collapsed ? -1 : 0}
                            onClick={() => openItem(item)}
                            className="flex w-full items-center gap-4 rounded-xl px-3 py-3.5 text-left text-base text-slate-600 outline-none transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:bg-slate-50 active:bg-slate-100"
                          >
                            <Icon className="h-6 w-6 shrink-0 text-slate-400" />
                            <span className="min-w-0 flex-1 truncate">{item.label}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex shrink-0 items-center gap-3 border-t border-slate-200 px-4 py-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-base font-semibold text-slate-600">
          {initial}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold leading-tight">
            {user?.nama || "Pengguna"}
          </p>
          <p className="truncate text-sm leading-tight text-slate-400">
            {user?.username ? `@${user.username}` : "—"}
          </p>
        </div>
        <button
          type="button"
          aria-label={enabled ? "Matikan suara" : "Nyalakan suara"}
          aria-pressed={enabled}
          title={enabled ? "Suara aktif" : "Suara mati"}
          onClick={toggleSound}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-slate-100 ${
            enabled ? "text-emerald-600" : "text-slate-300"
          }`}
        >
          {enabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
        </button>
        <button
          type="button"
          aria-label="Keluar"
          title="Keluar"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40"
        >
          <LogOut className="h-5 w-5" />
        </button>
      </div>
    </section>
  );
}
