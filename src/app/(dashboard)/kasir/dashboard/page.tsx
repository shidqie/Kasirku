"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QrCode, ScanBarcode, BookPlus, ShoppingCart } from "lucide-react";
import { formatRupiah } from "@/lib/formatters";

function getGreetingByHour(hour: number): string {
  if (hour >= 4 && hour < 11) return "Selamat pagi";
  if (hour >= 11 && hour < 15) return "Selamat siang";
  if (hour >= 15 && hour < 18) return "Selamat sore";
  return "Selamat malam";
}

export default function KasirDashboardPage() {
  const router = useRouter();
  const [userName, setUserName] = useState<string>("Kasir");
  const [greeting, setGreeting] = useState<string>(() => getGreetingByHour(new Date().getHours()));
  const [todayTotal, setTodayTotal] = useState<number>(0);
  const [todayCount, setTodayCount] = useState<number>(0);
  const [tunaiTotal, setTunaiTotal] = useState<number>(0);
  const [qrisTotal, setQrisTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    setGreeting(getGreetingByHour(new Date().getHours()));

    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user?.nama) setUserName(d.user.nama);
      })
      .catch(() => {});

    const today = new Date().toISOString().slice(0, 10);
    fetch(`/api/transactions?from=${today}&to=${today}&limit=200`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list: any[] = d?.transactions || d?.data || [];
        const valid = list.filter((t) => t.status === "SELESAI");
        let total = 0;
        let tunai = 0;
        let qris = 0;
        for (const t of valid) {
          const amt = Number(t.totalBayar ?? t.total ?? 0);
          total += amt;
          if (t.metodePembayaran === "TUNAI") tunai += amt;
          else if (t.metodePembayaran === "QRIS" || t.metodePembayaran === "TRANSFER") qris += amt;
        }
        setTodayTotal(total);
        setTodayCount(valid.length);
        setTunaiTotal(tunai);
        setQrisTotal(qris);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F1") {
        e.preventDefault();
        router.push("/kasir?qris=1");
      } else if (e.key === "F2") {
        e.preventDefault();
        router.push("/owner/produk");
      } else if (e.key === "F3") {
        e.preventDefault();
        router.push("/member");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router]);

  const shortcuts = [
    { label: "Quick QRIS", href: "/kasir?qris=1", icon: QrCode, keyHint: "F1" },
    { label: "Cek Harga", href: "/owner/produk", icon: ScanBarcode, keyHint: "F2" },
    { label: "Tambah Piutang", href: "/member", icon: BookPlus, keyHint: "F3" },
  ];

  return (
    <div className="max-w-xl mx-auto px-4 py-6 sm:py-10 space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
        {greeting}, {userName}
      </h1>

      <div className="space-y-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Penjualan hari ini
          </p>
          <p className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 mt-1 tabular-nums">
            {loading ? "..." : formatRupiah(todayTotal)}
          </p>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
            {loading ? "Memuat..." : `${todayCount} transaksi hari ini`}
          </p>
        </div>

        <div className="border-t border-slate-200 dark:border-zinc-800 pt-3 space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-zinc-400">Tunai</span>
            <span className="font-semibold text-slate-900 dark:text-zinc-100 tabular-nums">
              {formatRupiah(tunaiTotal)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-zinc-400">QRIS</span>
            <span className="font-semibold text-slate-900 dark:text-zinc-100 tabular-nums">
              {formatRupiah(qrisTotal)}
            </span>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-200 dark:border-zinc-800 divide-y divide-slate-200 dark:divide-zinc-800">
        {shortcuts.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center justify-between py-4 group hover:bg-slate-50/70 dark:hover:bg-zinc-900/50 -mx-2 px-2 rounded-xl transition-colors"
            >
              <span className="flex items-center gap-3 text-base font-semibold text-slate-900 dark:text-zinc-100">
                <Icon className="w-5 h-5 text-slate-600 dark:text-zinc-400" />
                {item.label}
              </span>
              <span className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-zinc-700 text-xs font-mono text-slate-500 dark:text-zinc-400">
                {item.keyHint}
              </span>
            </Link>
          );
        })}
      </div>

      <Link
        href="/kasir"
        className="w-full h-12 rounded-2xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-900 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
      >
        <ShoppingCart className="w-4 h-4" />
        Buka Kasir
      </Link>
    </div>
  );
}
