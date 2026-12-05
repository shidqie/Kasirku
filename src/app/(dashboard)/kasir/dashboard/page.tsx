"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { formatRupiah } from "@/lib/formatters";

interface Trx {
  id: string;
  nomorStruk: string;
  total: number;
  status: "SELESAI" | "BATAL";
  dibuatPada: string;
  pembayaran?: { metode: string }[];
}

interface PriceRow {
  id: string;
  namaProduk: string;
  hargaLama: number;
  hargaBaru: number;
  dibuatPada: string;
}

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function greeting(hour: number) {
  if (hour >= 4 && hour < 11) return "pagi";
  if (hour >= 11 && hour < 15) return "siang";
  if (hour >= 15 && hour < 18) return "sore";
  return "malam";
}

function shortDate(v: string) {
  const d = new Date(v);
  return `${d.getDate()} ${BULAN[d.getMonth()]}`;
}

function badge(row: PriceRow) {
  const pct = (Math.abs(row.hargaBaru - row.hargaLama) / (row.hargaLama || 1)) * 100;
  const txt = pct.toFixed(1).replace(".", ",").replace(",0", "");
  return `${row.hargaBaru > row.hargaLama ? "▲" : "▼"} ${txt}%`;
}

function localRange() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return {
    startDate: `${y}-${m}-${d}T00:00:00`,
    endDate: `${y}-${m}-${d}T23:59:59`,
  };
}

export default function BerandaPage() {
  const router = useRouter();
  const [nama, setNama] = useState("Akhfa");
  const [trx, setTrx] = useState<Trx[]>([]);
  const [prices, setPrices] = useState<PriceRow[]>([]);
  const [hour, setHour] = useState(() => new Date().getHours());
  const [visible, setVisible] = useState(8);
  const [loadingMore, setLoadingMore] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    const { startDate, endDate } = localRange();
    const [meRes, trxRes, priceRes] = await Promise.allSettled([
      fetch("/api/auth/me", { cache: "no-store" }),
      fetch(
        `/api/transactions?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(
          endDate
        )}`,
        { cache: "no-store" }
      ),
      fetch("/api/products/price-history?limit=100", { cache: "no-store" }),
    ]);

    if (meRes.status === "fulfilled" && meRes.value.ok) {
      const d = await meRes.value.json();
      if (d?.user?.nama) setNama(d.user.nama);
    }
    if (trxRes.status === "fulfilled" && trxRes.value.ok) {
      const d = await trxRes.value.json();
      setTrx(Array.isArray(d?.transactions) ? d.transactions : []);
    }
    if (priceRes.status === "fulfilled" && priceRes.value.ok) {
      const d = await priceRes.value.json();
      const rows: PriceRow[] = (Array.isArray(d?.history) ? d.history : [])
        .filter(
          (h: any) =>
            h.jenisPerubahan !== "HARGA_BELI" &&
            Number(h.hargaLama) !== Number(h.hargaBaru)
        )
        .map((h: any) => ({
          id: h.id,
          namaProduk: h.namaProduk,
          hargaLama: Number(h.hargaLama),
          hargaBaru: Number(h.hargaBaru),
          dibuatPada: h.dibuatPada,
        }));
      const seen = new Set<string>();
      setPrices(rows.filter((r) => (seen.has(r.namaProduk) ? false : (seen.add(r.namaProduk), true))));
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => setHour(new Date().getHours()), 60_000);
    const refresh = () => load();
    window.addEventListener("penjualan:baru", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(t);
      window.removeEventListener("penjualan:baru", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [load]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "F1") {
        e.preventDefault();
        router.push("/kasir?qris=1");
      } else if (e.key === "F2") {
        e.preventDefault();
        router.push("/owner/produk");
      } else if (e.key === "F3") {
        e.preventDefault();
        router.push("/member?tambah=1");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const summary = useMemo(() => {
    let total = 0;
    let count = 0;
    let tunai = 0;
    let qris = 0;
    for (const t of trx) {
      if (t.status !== "SELESAI") continue;
      const amount = Number(t.total) || 0;
      total += amount;
      count += 1;
      const metode = t.pembayaran?.[0]?.metode || "TUNAI";
      if (metode === "TUNAI") tunai += amount;
      else if (metode === "QRIS" || metode === "TRANSFER") qris += amount;
    }
    return { total, count, tunai, qris };
  }, [trx]);

  const more = useCallback(() => {
    const el = scrollRef.current;
    if (!el || loadingMore || visible >= trx.length) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 96) {
      setLoadingMore(true);
      timerRef.current = setTimeout(() => {
        setVisible((v) => Math.min(v + 8, trx.length));
        setLoadingMore(false);
      }, 650);
    }
  }, [loadingMore, trx.length, visible]);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const priceCards = prices.slice(0, 6);
  const visibleTrx = trx.slice(0, visible);

  return (
    <section className="h-full min-h-0 overflow-hidden bg-white text-slate-900">
      <div className="mx-auto flex h-full w-full max-w-xl flex-col px-5 pb-5 pt-5 sm:px-6 [@media(max-height:700px)]:pb-3 [@media(max-height:700px)]:pt-3">
        <h1 className="text-[26px] font-bold leading-tight tracking-tight sm:text-3xl">
          Selamat {greeting(hour)}, {nama}
        </h1>

        <div className="mt-6 flex items-end justify-between gap-3 [@media(max-height:700px)]:mt-3">
          <div className="min-w-0">
            <p className="text-sm text-slate-500">Pendapatan hari ini</p>
            <p
              aria-live="polite"
              className="mt-1 break-words text-[32px] font-extrabold leading-none tracking-tight tabular-nums sm:text-5xl [@media(max-height:700px)]:text-[28px]"
            >
              {formatRupiah(summary.total)}
            </p>
            <p className="mt-2 text-sm text-slate-400">{summary.count} transaksi hari ini</p>
          </div>
          <dl className="shrink-0 space-y-2 text-left">
            <div>
              <dt className="text-xs text-slate-500">Tunai</dt>
              <dd className="text-sm font-semibold tabular-nums">{formatRupiah(summary.tunai)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">QRIS</dt>
              <dd className="text-sm font-semibold tabular-nums">{formatRupiah(summary.qris)}</dd>
            </div>
          </dl>
        </div>

        <p className="mt-3 text-xs text-slate-400">
          Penjualan direset otomatis setiap pukul 00.00.
        </p>

        <div className="mt-4 shrink-0 border-t border-slate-200 pt-4 [@media(max-height:700px)]:mt-3 [@media(max-height:700px)]:pt-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight">Perubahan Harga</h2>
            <button
              type="button"
              onClick={() => router.push("/harga")}
              className="rounded-md px-1 py-0.5 text-sm text-slate-500 outline-none transition-colors hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              Lihat semua
            </button>
          </div>

          {priceCards.length ? (
            <ul className="-mx-5 mt-3 flex snap-x scroll-pl-5 gap-2.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:-mx-6 sm:scroll-pl-6 sm:px-6 [&::-webkit-scrollbar]:hidden">
              {priceCards.map((row) => {
                const up = row.hargaBaru > row.hargaLama;
                return (
                  <li key={row.id} className="w-44 shrink-0 snap-start">
                    <button
                      type="button"
                      onClick={() => router.push("/harga")}
                      className="block w-full rounded-xl border border-slate-100 p-3 text-left outline-none transition-colors hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-slate-900"
                    >
                      <span className="block truncate text-sm">{row.namaProduk}</span>
                      <span className="mt-1 block whitespace-nowrap text-base font-semibold tabular-nums">
                        {formatRupiah(row.hargaBaru)}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-xs">
                        <span className={`font-medium ${up ? "text-rose-600" : "text-emerald-600"}`}>
                          {badge(row)}
                        </span>
                        <span className="truncate text-slate-400 line-through">
                          {formatRupiah(row.hargaLama)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-400">Tidak ada perubahan harga.</p>
          )}
        </div>

        <div className="mt-4 flex min-h-0 flex-1 flex-col border-t border-slate-200 pt-4 [@media(max-height:700px)]:mt-3 [@media(max-height:700px)]:pt-3">
          <div className="flex shrink-0 items-center justify-between gap-3 pb-1">
            <h2 className="text-lg font-semibold tracking-tight">Riwayat Transaksi</h2>
            <button
              type="button"
              onClick={() => router.push("/transaksi")}
              className="rounded-md px-1 py-0.5 text-sm text-slate-500 outline-none transition-colors hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              Lihat semua
            </button>
          </div>

          <div
            ref={scrollRef}
            onScroll={more}
            data-scroll
            className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {visibleTrx.length ? (
              <ul className="divide-y divide-slate-100">
                {visibleTrx.map((t) => {
                  const batal = t.status === "BATAL";
                  const metode = t.pembayaran?.[0]?.metode || "TUNAI";
                  return (
                    <li key={t.id}>
                      <button
                        type="button"
                        onClick={() => router.push("/transaksi")}
                        className="flex w-full items-center gap-3 py-3 text-left outline-none transition-colors hover:bg-slate-50 focus-visible:bg-slate-50 [@media(max-height:700px)]:py-2"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-base font-semibold tabular-nums">
                            {t.nomorStruk}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-slate-400">
                            {shortDate(t.dibuatPada)} · {metode}
                          </span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-0.5">
                          <span
                            className={`text-base font-semibold tabular-nums ${
                              batal ? "text-slate-400 line-through" : "text-slate-900"
                            }`}
                          >
                            {formatRupiah(t.total)}
                          </span>
                          <span className={`text-xs ${batal ? "text-rose-500" : "text-slate-400"}`}>
                            {batal ? "Batal" : "Selesai"}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="border-t border-slate-100 py-10 text-center text-sm text-slate-400">
                Belum ada transaksi hari ini.
              </p>
            )}

            <div
              aria-live="polite"
              className="flex items-center justify-center gap-2 py-4 text-xs text-slate-400"
            >
              {loadingMore ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Memuat…
                </>
              ) : visibleTrx.length > 0 && visible >= trx.length ? (
                "Semua transaksi sudah ditampilkan"
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
