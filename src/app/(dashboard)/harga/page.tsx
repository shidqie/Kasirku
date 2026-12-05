"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { formatRupiah } from "@/lib/formatters";
import { PageHead, PageWrap, SmTabs, TabCount } from "@/components/ui/proto";

interface PriceRow {
  id: string;
  produkId: string;
  namaProduk: string;
  hargaLama: number;
  hargaBaru: number;
  dibuatPada: string;
  kat: string;
}

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const GR = "lg:grid-cols-[minmax(0,2fr)_7rem_7rem_10rem_5rem]";

function tgl(v: string) {
  const d = new Date(v);
  return `${d.getDate()} ${BULAN[d.getMonth()]}`;
}

function pct(row: PriceRow) {
  const value = (Math.abs(row.hargaBaru - row.hargaLama) / (row.hargaLama || 1)) * 100;
  return value.toFixed(1).replace(".", ",").replace(",0", "");
}

function badge(row: PriceRow) {
  return `${row.hargaBaru > row.hargaLama ? "▲" : "▼"} ${pct(row)}%`;
}

export default function HargaPage() {
  const [rows, setRows] = useState<PriceRow[]>([]);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("semua");

  useEffect(() => {
    let active = true;
    (async () => {
      const [historyRes, productRes] = await Promise.allSettled([
        fetch("/api/products/price-history?limit=200", { cache: "no-store" }),
        fetch("/api/products", { cache: "no-store" }),
      ]);

      const katById = new Map<string, string>();
      if (productRes.status === "fulfilled" && productRes.value.ok) {
        const d = await productRes.value.json();
        for (const p of d?.products || []) {
          if (p?.id) katById.set(p.id, p?.kategori?.nama || "Lainnya");
        }
      }

      let list: PriceRow[] = [];
      if (historyRes.status === "fulfilled" && historyRes.value.ok) {
        const d = await historyRes.value.json();
        list = (d?.history || [])
          .filter(
            (h: any) =>
              h.jenisPerubahan !== "HARGA_BELI" && Number(h.hargaLama) !== Number(h.hargaBaru)
          )
          .map((h: any) => ({
            id: h.id,
            produkId: h.produkId,
            namaProduk: h.namaProduk,
            hargaLama: Number(h.hargaLama),
            hargaBaru: Number(h.hargaBaru),
            dibuatPada: h.dibuatPada,
            kat: katById.get(h.produkId) || "Lainnya",
          }));
      }
      if (active) setRows(list);
    })();
    return () => {
      active = false;
    };
  }, []);

  const nUp = rows.filter((r) => r.hargaBaru > r.hargaLama).length;
  const nDn = rows.length - nUp;

  const filtered = useMemo(() => {
    const key = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (tab === "naik" && r.hargaBaru <= r.hargaLama) return false;
      if (tab === "turun" && r.hargaBaru >= r.hargaLama) return false;
      if (!key) return true;
      return r.namaProduk.toLowerCase().includes(key) || r.kat.toLowerCase().includes(key);
    });
  }, [rows, q, tab]);

  const tabs: [string, React.ReactNode][] = [
    ["semua", <>Semua<TabCount n={rows.length} /></>],
    ["naik", <>Naik<TabCount n={nUp} /></>],
    ["turun", <>Turun<TabCount n={nDn} /></>],
  ];

  return (
    <PageWrap width="4xl">
      <PageHead title="Perubahan Harga" sub="Pantau produk yang harganya naik atau turun.">
        <Link
          href="/owner/produk"
          className="hidden h-10 items-center justify-center rounded-lg border border-slate-200 px-3 text-sm text-slate-600 hover:bg-slate-50 sm:h-9 sm:inline-flex"
        >
          Produk &amp; Harga
        </Link>
      </PageHead>

      <div className="mt-4 grid shrink-0 grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-100 p-3 sm:p-4">
          <p className="text-xs text-slate-400">Harga naik</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-rose-600">{nUp}</p>
        </div>
        <div className="rounded-xl border border-slate-100 p-3 sm:p-4">
          <p className="text-xs text-slate-400">Harga turun</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-emerald-600">{nDn}</p>
        </div>
      </div>

      <label className="mt-3 flex h-10 shrink-0 items-center gap-2 rounded-xl bg-slate-50 pl-3 pr-2 focus-within:ring-1 focus-within:ring-slate-300">
        <Search className="h-4 w-4 text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari produk atau kategori"
          className="h-full min-w-0 flex-1 border-0 bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-400 sm:text-sm"
        />
      </label>

      <SmTabs tabs={tabs} value={tab} onChange={setTab} />

      <div data-scroll className="min-h-0 flex-1 overflow-y-auto pb-8">
        <div
          className={`sticky top-0 z-10 hidden items-center gap-3 border-b border-slate-200 bg-white py-2.5 text-xs text-slate-400 lg:grid ${GR}`}
        >
          <span>Produk</span>
          <span className="text-right">Harga lama</span>
          <span className="text-right">Harga baru</span>
          <span className="text-right">Perubahan</span>
          <span className="text-right">Tanggal</span>
        </div>

        {filtered.length ? (
          <ul>
            {filtered.map((row) => {
              const up = row.hargaBaru > row.hargaLama;
              const diff = Math.abs(row.hargaBaru - row.hargaLama);
              return (
                <li key={row.id} className="border-b border-slate-100">
                  <div
                    className={`hidden items-center gap-3 py-3.5 text-sm hover:bg-slate-50 lg:grid ${GR}`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{row.namaProduk}</p>
                      <p className="truncate text-xs text-slate-400">{row.kat}</p>
                    </div>
                    <p className="text-right tabular-nums text-slate-400 line-through">
                      {formatRupiah(row.hargaLama)}
                    </p>
                    <p className="text-right font-semibold tabular-nums">
                      {formatRupiah(row.hargaBaru)}
                    </p>
                    <div className="text-right">
                      <p className="tabular-nums">{formatRupiah(diff)}</p>
                      <p className={`text-xs font-medium ${up ? "text-rose-600" : "text-emerald-600"}`}>
                        {badge(row)}
                      </p>
                    </div>
                    <p className="text-right text-xs text-slate-400">{tgl(row.dibuatPada)}</p>
                  </div>

                  <div className="flex items-start justify-between gap-3 py-3.5 lg:hidden">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{row.namaProduk}</p>
                      <p className="truncate text-xs text-slate-400">
                        {row.kat} · {tgl(row.dibuatPada)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold tabular-nums">
                        {formatRupiah(row.hargaBaru)}
                      </p>
                      <p
                        className={`text-xs font-medium ${up ? "text-rose-600" : "text-emerald-600"}`}
                      >
                        {badge(row)}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="border-t border-slate-100 py-10 text-center text-sm text-slate-400">
            Tidak ada perubahan harga.
          </p>
        )}
      </div>
    </PageWrap>
  );
}
