"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PageHead, Select } from "@/components/ui/proto";
import { formatRupiah, formatDayDate } from "@/lib/formatters";

interface TopCustomer {
  id: string;
  kode: string;
  nama: string;
  jumlahTransaksi: number;
  totalBelanja: number;
  rataRata: number;
  transaksiTerakhir: string | null;
}

const PERIODS = [
  { value: "today", label: "Hari Ini" },
  { value: "7d", label: "Minggu Ini" },
  { value: "month", label: "Bulan Ini" },
  { value: "last_month", label: "Bulan Lalu" },
  { value: "year", label: "Tahun Ini" },
  { value: "all", label: "Semua" },
  { value: "custom", label: "Custom Tanggal" },
];

const GT =
  "grid grid-cols-[2.5rem_minmax(0,1fr)_auto_3.5rem] items-center gap-3 px-1 lg:grid-cols-[3.5rem_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_4.5rem] lg:px-2";

const LNK = "text-sm text-slate-700 underline underline-offset-4 hover:text-slate-900";

export default function PelangganTeratasPage() {
  const [period, setPeriod] = useState("month");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [topFrequent, setTopFrequent] = useState<TopCustomer[]>([]);
  const [topSpender, setTopSpender] = useState<TopCustomer[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ period });
      if (period === "custom" && startDate && endDate) {
        qs.set("start", startDate);
        qs.set("end", endDate);
      }
      const res = await fetch(`/api/pelanggan/analytics?${qs.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setTopFrequent(data.topFrequent || []);
        setTopSpender(data.topSpender || []);
      }
    } finally {
      setLoading(false);
    }
  }, [period, startDate, endDate]);

  useEffect(() => {
    if (period === "custom" && (!startDate || !endDate)) return;
    loadData();
  }, [period, startDate, endDate, loadData]);

  const table = (rows: TopCustomer[], kind: "a" | "b") => (
    <div className="mt-2 border-t border-slate-200">
      <div
        role="row"
        className={`hidden items-center gap-3 border-b border-slate-100 py-2.5 text-xs text-slate-400 lg:grid ${GT}`}
      >
        <span>Ranking</span>
        <span>Pelanggan</span>
        <span className="text-right">Transaksi</span>
        <span className="text-right">Total belanja</span>
        <span className="text-right">{kind === "a" ? "Terakhir" : "Rata-rata"}</span>
        <span />
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-slate-400">Memuat pelanggan…</p>
      ) : rows.length ? (
        rows.map((c, i) => (
          <div key={c.id} className={`${GT} border-b border-slate-100 py-3 text-sm`}>
            <span className="text-slate-400">#{i + 1}</span>
            <div className="min-w-0">
              <Link
                href={`/pelanggan/${c.id}`}
                className="block truncate font-medium hover:underline"
              >
                {c.nama}
              </Link>
              <p className="text-xs text-slate-400 lg:hidden">{c.jumlahTransaksi} transaksi</p>
            </div>
            <span className="hidden text-right text-slate-500 lg:block">
              {c.jumlahTransaksi} transaksi
            </span>
            <span
              className={`text-right ${
                kind === "b" ? "font-semibold" : "font-medium"
              } lg:block`}
            >
              {formatRupiah(c.totalBelanja)}
            </span>
            <span className="hidden text-right text-slate-500 lg:block">
              {kind === "a"
                ? c.transaksiTerakhir
                  ? formatDayDate(c.transaksiTerakhir)
                  : "-"
                : formatRupiah(c.rataRata)}
            </span>
            <Link href={`/pelanggan/${c.id}`} className={`${LNK} text-right`}>
              Detail
            </Link>
          </div>
        ))
      ) : (
        <p className="py-8 text-center text-sm text-slate-400">
          Belum ada transaksi pada periode ini
        </p>
      )}
    </div>
  );

  return (
    <section className="mx-auto flex h-full min-h-0 w-full max-w-6xl flex-col overflow-hidden bg-white p-4 text-slate-900 sm:p-6">
      <PageHead
        title="Pelanggan Teratas"
        sub="Analisis pembelian berdasarkan frekuensi dan total belanja."
      >
        <Select
          value={period}
          onChange={setPeriod}
          ariaLabel="Periode"
          className="w-40"
          options={PERIODS}
        />
      </PageHead>

      {period === "custom" && (
        <div className="mt-3 flex shrink-0 flex-wrap items-center gap-2 text-sm text-slate-500">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Tanggal mulai"
            className="h-9 rounded-lg border border-slate-200 px-2 text-sm outline-none focus:border-slate-900"
          />
          <span className="text-xs text-slate-400">s/d</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="Tanggal akhir"
            className="h-9 rounded-lg border border-slate-200 px-2 text-sm outline-none focus:border-slate-900"
          />
        </div>
      )}

      <div
        data-scroll
        className="mt-5 min-h-0 flex-1 space-y-8 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div>
          <h2 className="text-base font-semibold">Paling Sering Beli</h2>
          <p className="text-xs text-slate-400">
            Diurutkan berdasarkan jumlah transaksi selesai terbanyak.
          </p>
          {table(topFrequent, "a")}
        </div>

        <div>
          <h2 className="text-base font-semibold">Total Belanja Terbesar</h2>
          <p className="text-xs text-slate-400">
            Diurutkan berdasarkan akumulasi nominal pembelian terbesar.
          </p>
          {table(topSpender, "b")}
        </div>
      </div>
    </section>
  );
}
